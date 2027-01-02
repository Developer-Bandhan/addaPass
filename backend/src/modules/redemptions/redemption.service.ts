import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { openBranches, visitModeAt, type BranchInfo } from '../branches/branch.service';
import { whereScanned, qrError, type QrScan } from '../counter/bill-qr.service';
import { Customer } from '../customers/customer.model';
import { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { findBranch, type FoundBranch, type Position } from '../visit-requests/location';
import { lockCard, takeReward } from '../visits/membership.service';
import { usePrintedQrError } from '../visits/visit.service';
import { Redemption, type GivenMode } from './redemption.model';

export type RedemptionDetails = Redemption & { shop: Shop; customer: Customer };

/** Always with the customer or the shop, so nobody can reach a ticket that is not theirs. */
type TicketKey =
  | { id: string; customerId: string }
  | { id: string; shopId: string; branchId?: string | null };

export interface WhereRedeemed extends QrScan {
  position?: Position;
  /** The customer's answer, when the position fits more than one branch. */
  chosenBranchId?: string | null;
}

/**
 * The branch where the customer takes the item. A counter QR proves it. With the printed QR a shop
 * with one branch needs no proof, and one with more branches needs the customer's place.
 */
async function findRedeemBranch(
  shop: Shop,
  { position, chosenBranchId, ...qr }: WhereRedeemed,
): Promise<{ branch: { id: string | null }; choices?: undefined } | FoundBranch> {
  const open = await openBranches(shop);
  const printed = open.filter((branch) => branch.visitMode === 'approve');
  if (printed.length === 0 || (qr.token && printed.length < open.length)) {
    const scanned = await whereScanned(shop, qr);
    if (!scanned) throw qrError(shop);
    if ((await visitModeAt(shop, scanned.branchId)) === 'approve') throw usePrintedQrError();
    return { branch: { id: scanned.branchId } };
  }
  if (open.length === 1) return { branch: open[0]! };
  if (!position) {
    throw new AppError(400, 'LOCATION_NEEDED', 'Share your location, so that we know in which branch you are.');
  }
  return findBranch(printed, position, chosenBranchId);
}

/**
 * Takes a free item. With the printed QR the ticket waits in the branch's list until it hands over
 * the item. Returns the branches to choose from when the place fits more than one.
 * If the customer still has an unused ticket here, that one is returned first. A double tap or a
 * lost connection therefore neither gives two items nor loses one. The next gift comes after.
 */
export async function redeem(
  customer: Customer,
  shopId: string,
  where: WhereRedeemed,
): Promise<RedemptionDetails | { choices: BranchInfo[] }> {
  const shop = await getShop(shopId);
  const { branch, choices } = await findRedeemBranch(shop, where);
  if (!branch) return { choices };

  const ids = { shopId, customerId: customer.id };
  const redemption = await sequelize.transaction(async (transaction) => {
    // Taps at the same moment wait here, and then find the ticket of the first one.
    await lockCard(shopId, customer.id, transaction);
    const unused = await Redemption.findOne({
      where: { ...ids, status: 'active' },
      order: [['createdAt', 'ASC']],
      transaction,
    });
    // It was taken in another branch, but this one hands over the item.
    if (unused) return unused.update({ branchId: branch.id }, { transaction });
    const reward = await takeReward(shop, customer.id, transaction);
    if (reward) {
      return Redemption.create(
        { ...ids, branchId: branch.id, rewardText: reward.text },
        { transaction },
      );
    }
    throw new AppError(409, 'CARD_NOT_FULL', 'No free item is ready on your card yet.');
  });
  return Object.assign(redemption, { shop, customer });
}

const withDetails = {
  include: [
    // A ticket of a shop the admin turned off looks like it does not exist.
    { model: Shop, as: 'shop', required: true, where: { turnedOffAt: null } },
    { model: Customer, as: 'customer', required: true },
  ],
};

/** One ticket, also after it was used. */
export async function getRedemption(key: TicketKey): Promise<RedemptionDetails> {
  const redemption = await Redemption.findOne({ where: key, ...withDetails });
  if (!redemption) throw new AppError(404, 'REDEMPTION_NOT_FOUND', 'This free item was not found.');
  return redemption as RedemptionDetails;
}

export const listActive = (customerId: string): Promise<RedemptionDetails[]> =>
  Redemption.findAll({
    where: { customerId, status: 'active' },
    ...withDetails,
    order: [['createdAt', 'DESC']],
  }) as Promise<RedemptionDetails[]>;

/** The tickets a shop still has to give an item for, the newest first. `branchId` undefined: all branches. */
export const listForShop = (shopId: string, branchId?: string | null): Promise<RedemptionDetails[]> =>
  Redemption.findAll({
    where: { shopId, status: 'active', ...(branchId !== undefined && { branchId }) },
    ...withDetails,
    order: [['createdAt', 'DESC']],
    limit: 100,
  }) as Promise<RedemptionDetails[]>;

/** Marks the item as given. Of two people who do this at the same moment, only one succeeds. */
export async function give(
  key: TicketKey,
  mode: GivenMode,
  staffDeviceId: string | null = null,
): Promise<RedemptionDetails> {
  const [changed] = await Redemption.update(
    { status: 'given', givenAt: new Date(), givenMode: mode, givenByDeviceId: staffDeviceId },
    { where: { ...key, status: 'active' } },
  );
  const redemption = await getRedemption(key);
  if (changed === 0) {
    throw redemption.status === 'given'
      ? new AppError(409, 'ALREADY_GIVEN', 'This free item was already given.')
      : new AppError(409, 'TICKET_EXPIRED', 'This ticket is not valid any more.');
  }
  return redemption;
}

/** Only when the shop chose this mode: in scan mode the customer's phone must not decide it. */
export async function giveByTap(key: TicketKey): Promise<RedemptionDetails> {
  const { shop, branchId } = await getRedemption(key);
  if ((await visitModeAt(shop, branchId)) === 'approve') {
    throw new AppError(409, 'SHOP_CONFIRMS', 'The shop confirms this item on its own phone.');
  }
  if (shop.redeemMode !== 'tap') {
    throw new AppError(409, 'SCAN_NEEDED', 'The shop must scan the QR on this ticket.');
  }
  return give(key, 'tap');
}
