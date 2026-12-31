/**
 * The gifts of a shop: up to 2 smaller ones on the way, then the free item, which empties the
 * card. Each gift is taken once per card. The same rules as backend/src/modules/visits/reward-steps.ts.
 */
export interface RewardStep {
  visits: number;
  text: string;
  /** A picture the owner chose. Missing or null: none, a gift icon is shown. */
  imageUrl?: string | null;
}

export const MAX_EXTRA_REWARDS = 9; // 10 rewards with the free item

interface RewardShop {
  rewardText: string;
  rewardImageUrl?: string | null;
  visitsRequired: number;
  extraRewards: RewardStep[];
}

/** "5 visits", or "5 visits in 30 days" when the shop has a time limit. */
export const visitsText = (shop: { visitsRequired: number; rewardDays?: number | null }) =>
  `${shop.visitsRequired} visits${shop.rewardDays ? ` in ${formatDays(shop.rewardDays)}` : ""}`;

export const formatDays = (days: number) => `${days} ${days === 1 ? "day" : "days"}`;

/** All gifts, fewest visits first. The last one is the free item. */
export const rewardSteps = (shop: RewardShop): RewardStep[] => [
  ...[...shop.extraRewards].sort((a, b) => a.visits - b.visits),
  { visits: shop.visitsRequired, text: shop.rewardText, imageUrl: shop.rewardImageUrl ?? null },
];

/** The gift that can be taken now. `takenUpTo`: the visits of the last smaller gift taken. */
export const readyReward = (shop: RewardShop, count: number, takenUpTo: number) =>
  rewardSteps(shop).find(
    (step, i, all) => count >= step.visits && (i === all.length - 1 || step.visits > takenUpTo),
  ) ?? null;

/** The next gift that is not reached yet, or null when the card is full. */
export const nextReward = (shop: RewardShop, count: number) =>
  rewardSteps(shop).find((step) => step.visits > count) ?? null;

/** The text for a card: the gift that is ready, or how far the next one is. */
export function cardStatus(shop: RewardShop, count: number, takenUpTo: number) {
  const ready = readyReward(shop, count, takenUpTo);
  if (ready) return { isReady: true, left: 0, reward: ready };
  const next = nextReward(shop, count) ?? rewardSteps(shop).at(-1)!;
  return { isReady: false, left: next.visits - count, reward: next };
}
