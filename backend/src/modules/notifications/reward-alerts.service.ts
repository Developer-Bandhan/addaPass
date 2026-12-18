import type { Shop } from '../shops/shop.model';

/**
 * The alerts that go to a customer by themselves after a visit: when a reward is 2 visits away,
 * 1 visit away, and ready. The owner can turn the first two off and change all texts.
 * `{reward}` in a text becomes the reward, like "1 Plate Momo".
 */
export const REWARD_ALERT_KEYS = ['two', 'one', 'ready'] as const;
export type RewardAlertKey = (typeof REWARD_ALERT_KEYS)[number];

export interface RewardAlert {
  on: boolean;
  title: string;
  body: string;
}

export type RewardAlerts = Record<RewardAlertKey, RewardAlert>;

export const REWARD_PLACEHOLDER = '{reward}';

export const DEFAULT_REWARD_ALERTS: RewardAlerts = {
  two: { on: true, title: 'Only 2 visits to go! ⭐', body: 'Two more visits and you get {reward} free.' },
  one: { on: true, title: 'Next visit FREE! 🎉', body: 'One more visit and you get {reward} free.' },
  ready: { on: true, title: 'Your free item is ready! 🎁', body: 'Come and get your {reward}.' },
};

/** The shop's alerts, with the ready-made ones for anything it did not change. */
export function getRewardAlerts(shop: Shop): RewardAlerts {
  const own = shop.rewardAlerts ?? {};
  const alerts = Object.fromEntries(
    REWARD_ALERT_KEYS.map((key) => [key, { ...DEFAULT_REWARD_ALERTS[key], ...own[key] }]),
  ) as RewardAlerts;
  alerts.ready.on = true; // The customer must always learn that a reward is waiting.
  return alerts;
}

export async function saveRewardAlerts(shop: Shop, input: RewardAlerts): Promise<RewardAlerts> {
  await shop.update({ rewardAlerts: { ...input, ready: { ...input.ready, on: true } } });
  return getRewardAlerts(shop);
}

/** The title and message for a customer, with the reward filled in. */
export const fillRewardAlert = ({ title, body }: RewardAlert, reward: string) => ({
  title: title.replaceAll(REWARD_PLACEHOLDER, reward).slice(0, 255),
  body: body.replaceAll(REWARD_PLACEHOLDER, reward).slice(0, 255),
});
