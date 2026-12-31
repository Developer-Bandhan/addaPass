import { randomBytes } from 'node:crypto';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { trialPlan } from '../billing/subscription.service';
import { BillQr } from '../counter/bill-qr.model';
import { getVisiblePosters } from '../settings/poster-designs.service';
import { deleteUnusedImages } from '../uploads/upload.service';
import { Owner } from '../owners/owner.model';
import { Shop } from './shop.model';
import type { RewardStep } from '../visits/reward-steps';
import type { CreateShopInput, UpdateShopInput } from './shop.validation';

/** Smaller gifts come before the free item, each at its own number of visits. Sorted. */
function checkGifts(extraRewards: RewardStep[], visitsRequired: number): RewardStep[] {
  const fail = (message: string) => new AppError(400, 'WRONG_GIFTS', message);
  const visits = extraRewards.map((gift) => gift.visits);
  if (visits.some((n) => n >= visitsRequired)) {
    throw fail(`A smaller gift must come before visit ${visitsRequired}, the free item.`);
  }
  if (new Set(visits).size !== visits.length) {
    throw fail('Two gifts cannot be at the same visit.');
  }
  return [...extraRewards].sort((a, b) => a.visits - b.visits);
}

const createQrSecret = () => randomBytes(32).toString('hex');

export const listShops = (ownerId: string): Promise<Shop[]> =>
  Shop.findAll({ where: { ownerId }, order: [['createdAt', 'ASC']] });

/** The owner's answer for a shop the admin turned off. The owner app shows its own page for it. */
export const turnedOffError = () =>
  new AppError(403, 'SHOP_TURNED_OFF', 'AddaPass turned this shop off. Please contact AddaPass.');

/**
 * Finds a shop only if it belongs to this owner. Other shops look like they do not exist.
 * A shop the admin turned off cannot be used.
 */
export async function getOwnedShop(ownerId: string, shopId: string): Promise<Shop> {
  const shop = await Shop.findOne({ where: { id: shopId, ownerId } });
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  if (shop.turnedOffAt) throw turnedOffError();
  return shop;
}

export const createShop = (ownerId: string, input: CreateShopInput): Promise<Shop> =>
  sequelize.transaction(async (transaction) => {
    // Locking the owner row makes a double tap wait here instead of creating two shops.
    await Owner.findByPk(ownerId, { transaction, lock: transaction.LOCK.UPDATE });
    if ((await Shop.count({ where: { ownerId }, transaction })) > 0) {
      throw new AppError(409, 'SHOP_EXISTS', 'You already have a shop.');
    }
    return Shop.create(
      {
        ...input,
        extraRewards: checkGifts(input.extraRewards, input.visitsRequired),
        ownerId,
        qrSecret: createQrSecret(),
        ...(await trialPlan()),
      },
      { transaction },
    );
  });

export async function updateShop(
  ownerId: string,
  shopId: string,
  { location, ...input }: UpdateShopInput,
): Promise<Shop> {
  const shop = await getOwnedShop(ownerId, shopId);
  const extraRewards = checkGifts(
    input.extraRewards ?? shop.extraRewards,
    input.visitsRequired ?? shop.visitsRequired,
  );
  // Without it nobody could be checked, and no visit could be counted.
  if (input.visitMode === 'approve' && !location && shop.latitude === null) {
    throw new AppError(400, 'NO_SHOP_LOCATION', 'Set the location of your shop first.');
  }
  // The page was open while the admin hid this design.
  if (input.poster && !(await getVisiblePosters()).includes(input.poster.design)) {
    throw new AppError(409, 'POSTER_HIDDEN', 'This poster is not available any more. Please reload the page.');
  }
  const before = shopImages(shop);
  // Cards that were already started get all the new days from today, so nobody loses visits at once.
  const isNewLimit = input.rewardDays !== undefined && input.rewardDays !== shop.rewardDays;
  const rewardDaysFrom = isNewLimit ? new Date() : shop.rewardDaysFrom;
  await shop.update({ ...input, ...location, extraRewards, rewardDaysFrom });
  // A logo, reward picture or poster photo that was changed or taken out is deleted, so the disk does not fill.
  const after = shopImages(shop);
  await deleteUnusedImages(before.filter((url) => !after.includes(url)));
  return shop;
}

/** The pictures a shop uses: logo, free item, smaller gifts and the poster photo. */
export const shopImages = (shop: Shop): string[] =>
  [
    shop.logoUrl,
    shop.rewardImageUrl,
    shop.poster?.photoUrl,
    ...shop.extraRewards.map((gift) => gift.imageUrl),
  ].filter((url): url is string => !!url);

/** Makes every QR shown or photographed so far useless. Counter screens get a new one by themselves. */
export async function replaceQrSecret(ownerId: string, shopId: string): Promise<void> {
  const shop = await getOwnedShop(ownerId, shopId);
  await shop.update({ qrSecret: createQrSecret() });
  await BillQr.destroy({ where: { shopId: shop.id } });
}

/** Finds a shop for customers. A shop the admin turned off looks like it does not exist. */
export async function getShop(shopId: string): Promise<Shop> {
  const shop = await Shop.findByPk(shopId);
  if (!shop || shop.turnedOffAt) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  return shop;
}

/** Finds any shop, also one that is turned off. For the admin. */
export async function getAnyShop(shopId: string): Promise<Shop> {
  const shop = await Shop.findByPk(shopId);
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  return shop;
}
