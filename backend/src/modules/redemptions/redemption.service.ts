import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { isQrTokenValid } from '../counter/qr-token.service';
import { Customer } from '../customers/customer.model';
import { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { lockCard, takeReward } from '../visits/membership.service';
import { Redemption, type GivenMode } from './redemption.model';

export type RedemptionDetails = Redemption & { shop: Shop; customer: Customer };

/** Always with the customer or the shop, so nobody can reach a ticket that is not theirs. */
type TicketKey = { id: string; customerId: string } | { id: string; shopId: string };

/**
 * Takes a free item. The counter QR proves that the customer is at the shop. A shop with the
 * printed QR needs no proof: the ticket waits in its list until it hands over the item.
 * If the customer still has an unused ticket here, that one is returned first. A double tap or a
 * lost connection therefore neither gives two items nor loses one. The next gift comes after.
 */
export async function redeem(
  customer: Customer,
  shopId: string,
  qrToken: string | undefined,
): Promise<RedemptionDetails> {
  const shop = await getShop(shopId);
  if (shop.visitMode === 'counter' && !isQrTokenValid(shop, qrToken ?? '')) {
    throw new AppError(
      400,
      'QR_EXPIRED',
      'This QR is expired. Please scan the QR on the counter.',
    );
  }

  const ids = { shopId, customerId: customer.id };
  const redemption = await sequelize.transaction(async (transaction) => {
    // Taps at the same moment wait here, and then find the ticket of the first one.
    await lockCard(shopId, customer.id, transaction);
    const unused = await Redemption.findOne({
      where: { ...ids, status: 'active' },
      order: [['createdAt', 'ASC']],
      transaction,
    });
    if (unused) return unused;
    const reward = await takeReward(shop, customer.id, transaction);
    if (reward) return Redemption.create({ ...ids, rewardText: reward.text }, { transaction });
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

/** The tickets a shop still has to give an item for, the newest first. */
export const listForShop = (shopId: string): Promise<RedemptionDetails[]> =>
  Redemption.findAll({
    where: { shopId, status: 'active' },
    ...withDetails,
    order: [['createdAt', 'DESC']],
    limit: 100,
  }) as Promise<RedemptionDetails[]>;

/** Marks the item as given. Of two people who do this at the same moment, only one succeeds. */
export async function give(key: TicketKey, mode: GivenMode): Promise<RedemptionDetails> {
  const [changed] = await Redemption.update(
    { status: 'given', givenAt: new Date(), givenMode: mode },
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
  const { shop } = await getRedemption(key);
  if (shop.visitMode === 'approve') {
    throw new AppError(409, 'SHOP_CONFIRMS', 'The shop confirms this item on its own phone.');
  }
  if (shop.redeemMode !== 'tap') {
    throw new AppError(409, 'SCAN_NEEDED', 'The shop must scan the QR on this ticket.');
  }
  return give(key, 'tap');
}
