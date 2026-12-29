import { AppError } from '../../utils/app-error';
import type { Shop } from '../shops/shop.model';
import { BillingSettings } from './billing.model';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * trial: free days of a new shop. active: paid.
 * due: the plan ended, but everything still works for a few days.
 * stopped: visits are not counted and offers cannot be sent.
 */
export const PLAN_STATUSES = ['trial', 'active', 'due', 'stopped'] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

/** The same as getPlan, for lists. `s` is the shops table. */
export const PLAN_STATUS_SQL = `
  CASE
    WHEN s.plan_ends_at > now() THEN CASE WHEN s.is_trial THEN 'trial' ELSE 'active' END
    WHEN s.plan_ends_at
         + (SELECT grace_days FROM billing_settings) * interval '1 day' > now() THEN 'due'
    ELSE 'stopped'
  END`;

export const getSettings = (): Promise<BillingSettings> =>
  BillingSettings.findByPk(1, { rejectOnEmpty: true });

/** What a shop that is created now gets: its free days, and the limits in them. */
export async function trialPlan() {
  const { trialDays, trialBranches, trialCounters } = await getSettings();
  return {
    planEndsAt: new Date(Date.now() + trialDays * DAY_MS),
    maxBranches: trialBranches,
    maxCounters: trialCounters,
  };
}

export interface ShopPlan {
  status: PlanStatus;
  endsAt: Date;
  /** When things stop if nobody pays. */
  stopsAt: Date;
  /** Full or started days until `endsAt`, or until `stopsAt` when it is due. */
  daysLeft: number;
}

export async function getPlan(shop: Shop): Promise<ShopPlan> {
  const { graceDays } = await getSettings();
  const endsAt = shop.planEndsAt;
  const stopsAt = new Date(endsAt.getTime() + graceDays * DAY_MS);
  const now = new Date();
  const status =
    endsAt > now ? (shop.isTrial ? 'trial' : 'active') : stopsAt > now ? 'due' : 'stopped';
  const nextChange = status === 'due' ? stopsAt : endsAt;
  const daysLeft = Math.max(0, Math.ceil((nextChange.getTime() - now.getTime()) / DAY_MS));
  return { status, endsAt, stopsAt, daysLeft };
}

export const isStopped = async (shop: Shop): Promise<boolean> =>
  (await getPlan(shop)).status === 'stopped';

/** For things that the owner does. */
export async function requirePlan(shop: Shop): Promise<void> {
  if (await isStopped(shop)) {
    throw new AppError(403, 'PLAN_ENDED', 'Your plan has ended. Please renew it to do this.');
  }
}

/** For things that customers do. They must not read about the shop's unpaid bill. */
export async function requireOpenCard(shop: Shop): Promise<void> {
  if (await isStopped(shop)) {
    throw new AppError(
      403,
      'SHOP_PAUSED',
      'This shop is not taking new loyalty card members right now.',
    );
  }
}
