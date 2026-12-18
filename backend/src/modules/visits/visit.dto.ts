import { toPublicShopDto } from '../shops/shop.dto';
import type { Shop } from '../shops/shop.model';
import type { Membership } from './membership.model';
import { readyReward } from './reward-steps';
import type { VisitResult } from './visit.service';

export const toCardDto = (membership: Membership, shop: Shop) => ({
  shop: toPublicShopDto(shop),
  // The owner may have lowered the number of visits after the customer collected more.
  count: Math.min(membership.currentCount, shop.visitsRequired),
  isRewardReady: readyReward(shop, membership.currentCount, membership.lastRewardVisits) !== null,
  /** The visits of the last smaller gift taken. The page works out the rest from the shop. */
  takenUpTo: membership.lastRewardVisits,
  totalVisits: membership.totalVisits,
  lastVisitAt: membership.lastVisitAt,
  /** False when the customer muted this shop's notifications. */
  notificationsOn: !membership.notificationsOff,
});

export const toVisitDto = (result: VisitResult & { shop: Shop }) => ({
  status: result.status,
  card: toCardDto(result.membership, result.shop),
  // The shop's fixed gap, not the time left: people would wait in the shop for another visit.
  visitGapMinutes: result.shop.visitGapMinutes,
});
