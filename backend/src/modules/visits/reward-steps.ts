import type { Shop } from '../shops/shop.model';

/**
 * A shop gives its free item after `visitsRequired` visits. It can also give up to 2 smaller
 * gifts on the way, like a tea at 5 visits. Each gift is taken once per card. The card is
 * emptied when the last one, the free item, is taken.
 */
export interface RewardStep {
  visits: number;
  text: string;
  /** A picture the owner chose, from the uploads module. Missing or null: none. */
  imageUrl?: string | null;
}

export const MAX_EXTRA_REWARDS = 9; // 10 rewards with the free item

/** All gifts of a shop, fewest visits first. The last one is the free item. */
export const rewardSteps = (shop: Shop): RewardStep[] => [
  ...[...shop.extraRewards].sort((a, b) => a.visits - b.visits),
  { visits: shop.visitsRequired, text: shop.rewardText, imageUrl: shop.rewardImageUrl },
];

/**
 * The gift that can be taken now: the one with the fewest visits that was not taken yet.
 * `takenUpTo` is the visits of the last smaller gift taken on this card.
 */
export function readyReward(shop: Shop, count: number, takenUpTo: number): RewardStep | null {
  return (
    rewardSteps(shop).find(
      (step, i, all) =>
        count >= step.visits && (i === all.length - 1 || step.visits > takenUpTo),
    ) ?? null
  );
}

/** The next gift that is not reached yet, or null when the card is full. */
export const nextReward = (shop: Shop, count: number): RewardStep | null =>
  rewardSteps(shop).find((step) => step.visits > count) ?? null;

// The same rules in SQL, for lists. `m` is memberships, `s` is shops.

const EXTRA_AT = (condition: string) => `EXISTS (
  SELECT 1 FROM jsonb_array_elements(s.extra_rewards) r
  WHERE (r->>'visits')::int > m.last_reward_visits AND ${condition})`;

/** A gift can be taken now. */
export const REWARD_READY_SQL = `(m.current_count >= s.visits_required
  OR ${EXTRA_AT("(r->>'visits')::int <= m.current_count")})`;

/** No gift is ready, and the next visit brings one. */
export const ONE_AWAY_SQL = `(NOT ${REWARD_READY_SQL} AND (m.current_count = s.visits_required - 1
  OR ${EXTRA_AT("(r->>'visits')::int = m.current_count + 1")}))`;
