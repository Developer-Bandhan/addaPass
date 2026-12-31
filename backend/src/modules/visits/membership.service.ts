import type { Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { expireCard, FINISHED_CARD } from './card-expiry.service';
import { Membership } from './membership.model';
import { readyReward, type RewardStep } from './reward-steps';
import { joinShop, type JoinSource, type VisitResult } from './visit.service';

export type Card = Membership & { shop: Shop };

/** All shops a customer has joined, last visited first. */
export async function listCards(customerId: string): Promise<Card[]> {
  const cards = await Membership.findAll({
    where: { customerId },
    // A shop the admin turned off is not shown.
    include: [{ model: Shop, as: 'shop', required: true, where: { turnedOffAt: null } }],
    order: [[sequelize.literal('COALESCE("last_visit_at", "joined_at")'), 'DESC']],
  });
  return cards as Card[];
}

export const findMembership = (shopId: string, customerId: string): Promise<Membership | null> =>
  Membership.findOne({ where: { shopId, customerId } });

/** Joins a shop with an account that is already logged in. */
export async function joinAsCustomer(
  shopId: string,
  customerId: string,
  source: JoinSource,
): Promise<VisitResult & { shop: Shop }> {
  const shop = await getShop(shopId);
  const result = await sequelize.transaction((transaction) =>
    joinShop(shop, customerId, source, transaction),
  );
  return { ...result, shop };
}

/** Makes other redeems of this card wait until the transaction ends. */
export const lockCard = (shopId: string, customerId: string, transaction: Transaction) =>
  Membership.findOne({ where: { shopId, customerId }, transaction, lock: transaction.LOCK.UPDATE });

/**
 * Takes the gift that is ready, the one with the fewest visits first. The free item at the end
 * empties the card, and so does the last gift that was ready on a card that ran out. Returns null when no gift is ready.
 * The row lock makes a second redeem at the same moment wait, and then see what is left.
 */
export async function takeReward(
  shop: Shop,
  customerId: string,
  transaction: Transaction,
): Promise<RewardStep | null> {
  const membership = await lockCard(shop.id, customerId, transaction);
  if (!membership) return null;
  const reward = readyReward(shop, membership.currentCount, membership.lastRewardVisits);
  if (!reward) return null;
  const isLast = reward.visits === shop.visitsRequired;
  await membership.update(
    {
      ...(isLast ? FINISHED_CARD : { lastRewardVisits: reward.visits }),
      totalRedeemed: membership.totalRedeemed + 1,
    },
    { transaction },
  );
  const next = readyReward(shop, membership.currentCount, membership.lastRewardVisits);
  await expireCard(shop, membership, next !== null, new Date(), transaction);
  return reward;
}

/** Mutes or unmutes one shop's notifications for this customer. Only for a member. */
export async function setShopNotifications(
  shopId: string,
  customerId: string,
  on: boolean,
): Promise<void> {
  const [changed] = await Membership.update(
    { notificationsOff: !on },
    { where: { shopId, customerId } },
  );
  if (changed === 0) throw new AppError(404, 'NOT_A_MEMBER', 'You have no card at this shop.');
}
