import { toPublicShopDto } from '../shops/shop.dto';
import type { Shop } from '../shops/shop.model';
import { cardEnd } from './card-expiry.service';
import type { Membership } from './membership.model';
import { readyReward } from './reward-steps';

/** The last moment of the card's last day, so that its date is that day. */
function lastDay(shop: Shop, membership: Membership): Date | null {
  const end = cardEnd(shop, membership);
  return end && new Date(end.getTime() - 1);
}

export const toCardDto = (membership: Membership, shop: Shop) => ({
  shop: toPublicShopDto(shop),
  // The owner may have lowered the number of visits after the customer collected more.
  count: Math.min(membership.currentCount, shop.visitsRequired),
  isRewardReady: readyReward(shop, membership.currentCount, membership.lastRewardVisits) !== null,
  /** The visits of the last smaller gift taken. The page works out the rest from the shop. */
  takenUpTo: membership.lastRewardVisits,
  /** The last day to fill the card. Null: no limit, or nothing to lose. */
  lastDay: lastDay(shop, membership),
  /** The card before this one ran out. Only told until the second visit of the new one. */
  hasExpired: membership.cardExpiredAt != null && membership.currentCount <= 1,
  totalVisits: membership.totalVisits,
  lastVisitAt: membership.lastVisitAt,
  /** False when the customer muted this shop's notifications. */
  notificationsOn: !membership.notificationsOff,
});

export const toVisitDto = (result: { status: string; membership: Membership; shop: Shop }) => ({
  status: result.status,
  card: toCardDto(result.membership, result.shop),
  // The shop's fixed gap, not the time left: people would wait in the shop for another visit.
  visitGapMinutes: result.shop.visitGapMinutes,
});
