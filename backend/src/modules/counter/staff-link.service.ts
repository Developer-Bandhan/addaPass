import { Op } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { branchNames, lockShop, requireOpenBranch } from '../branches/branch.service';
import { Shop } from '../shops/shop.model';
import { addDevice, requireCounterRoom } from './counter-device.service';
import { StaffLink } from './staff-link.model';

/*
 * The owner never logs in on a staff phone: it opens this link, and becomes a phone of one branch.
 */

export const STAFF_LINK_MINUTES = 10;
const DELETE_AFTER_MS = 24 * 60 * 60_000;

/** Fails with COUNTER_LIMIT when the plan allows no more phones and the owner did not pick one to stop. */
export async function createStaffLink(
  shop: Shop,
  { branchId, replaceId }: { branchId: string | null; replaceId: string | null },
): Promise<{ id: string; token: string }> {
  const token = createToken();
  const now = Date.now();
  const link = await sequelize.transaction(async (transaction) => {
    const locked = await lockShop(shop.id, transaction);
    await requireOpenBranch(locked, branchId, transaction);
    await requireCounterRoom(locked, [replaceId], transaction);
    await StaffLink.destroy({
      where: { shopId: shop.id, expiresAt: { [Op.lt]: new Date(now - DELETE_AFTER_MS) } },
      transaction,
    });
    return StaffLink.create(
      {
        shopId: shop.id,
        branchId,
        replaceId,
        tokenHash: hashToken(token),
        expiresAt: new Date(now + STAFF_LINK_MINUTES * 60_000),
      },
      { transaction },
    );
  });
  return { id: link.id, token };
}

/** For the owner's screen, which waits until the staff phone is ready. */
export const isStaffLinkUsed = async (shopId: string, id: string): Promise<boolean> =>
  (await StaffLink.count({ where: { id, shopId, usedAt: { [Op.not]: null } } })) > 0;

const linkError = () =>
  new AppError(404, 'LINK_NOT_VALID', 'This link was already used or is too old. Ask the owner for a new one.');

const goodLink = (token: string) => ({
  tokenHash: hashToken(token),
  usedAt: null,
  expiresAt: { [Op.gt]: new Date() },
});

async function linkShop(shopId: string): Promise<Shop> {
  const shop = await Shop.findByPk(shopId);
  if (!shop || shop.turnedOffAt) throw linkError();
  return shop;
}

/** What the phone asks before it takes the link: which shop and branch is this for? */
export async function readStaffLink(token: string): Promise<{ shopName: string; branchName: string }> {
  const link = await StaffLink.findOne({ where: goodLink(token) });
  if (!link) throw linkError();
  const shop = await linkShop(link.shopId);
  return { shopName: shop.name, branchName: (await branchNames(shop, [link.branchId])).get(link.branchId)! };
}

/** Turns the phone into the staff phone of the branch, and returns its token. */
export async function acceptStaffLink(
  token: string,
  name: string,
  oldToken: string | null,
): Promise<string> {
  const found = await StaffLink.findOne({ where: goodLink(token) });
  if (!found) throw linkError();
  await linkShop(found.shopId);
  return sequelize.transaction(async (transaction) => {
    const shop = await lockShop(found.shopId, transaction);
    // Two phones that open the same link: only the first one gets it.
    const [taken] = await StaffLink.update(
      { usedAt: new Date() },
      { where: goodLink(token), transaction },
    );
    if (taken === 0) throw linkError();
    const { branchId, replaceId } = found;
    return addDevice(shop, { name, branchId, replaceId, isStaff: true }, oldToken, transaction);
  });
}
