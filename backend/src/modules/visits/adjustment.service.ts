import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { requirePlan } from '../billing/subscription.service';
import { queueCardAlert } from '../notifications/automatic.service';
import type { Shop } from '../shops/shop.model';
import { CountAdjustment } from './count-adjustment.model';
import { Membership } from './membership.model';

/**
 * The owner corrects a card by one stamp. Total visits stay as they are.
 * Needs a plan, or a shop could go on counting by hand.
 */
export async function adjustCount(input: {
  shop: Shop;
  customerId: string;
  ownerId: string;
  delta: 1 | -1;
  reason: string;
}): Promise<Membership> {
  await requirePlan(input.shop);
  return sequelize.transaction(async (transaction) => {
    const { shop, customerId, ownerId, delta, reason } = input;
    const ids = { shopId: shop.id, customerId };
    const membership = await Membership.findOne({
      where: ids,
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!membership) throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');

    // Above the limit when the owner lowered the number of visits: -1 must then change what is seen.
    const count = Math.min(membership.currentCount, shop.visitsRequired);
    if (delta === -1 && count === 0) {
      throw new AppError(400, 'CARD_EMPTY', 'The count is already 0.');
    }
    if (delta === 1 && count === shop.visitsRequired) {
      throw new AppError(400, 'CARD_FULL', 'This card is already full.');
    }

    await membership.update({ currentCount: count + delta }, { transaction });
    await CountAdjustment.create({ ...ids, ownerId, delta, reason }, { transaction });
    if (delta === 1) await queueCardAlert(shop, membership, transaction);
    return membership;
  });
}
