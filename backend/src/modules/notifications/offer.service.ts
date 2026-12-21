import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { requirePlan } from '../billing/subscription.service';
import { Shop } from '../shops/shop.model';
import { countAudience, type Audience } from './audience.service';
import { saveRecipients } from './inbox.service';
import { Notification } from './notification.model';
import { OfferSettings } from './offer-settings.model';
import { wakeSender } from './sender.service';

const DAY_MS = 24 * 60 * 60 * 1000;
export const MONTH_DAYS = 30;
/** India is 5:30 hours ahead of UTC, all year. */
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** Midnight in India at the start of the day of `now`. */
const indianDayStart = (now: number) =>
  Math.floor((now + INDIA_OFFSET_MS) / DAY_MS) * DAY_MS - INDIA_OFFSET_MS;

export interface OfferQuota {
  /** The admin stopped this shop's offers. */
  stopped: boolean;
  /** No limits: for all shops or for this one. */
  unlimited: boolean;
  perMonth: number;
  perDay: number;
  /** Offers in the last 30 days and today, without extra ones. */
  usedMonth: number;
  usedToday: number;
  /** Offers the admin gave for special days. Used when the limits are reached. */
  extra: number;
  canSend: boolean;
  /** When the limits allow the next offer, when none can be sent now. Null: not by waiting. */
  nextAt: Date | null;
}

export const getOfferSettings = async (transaction?: Transaction) =>
  (await OfferSettings.findByPk(1, { transaction, rejectOnEmpty: true })).get({ plain: true });

/** How many offers this shop can send now. `shop` must be fresh, e.g. just locked. */
export async function getQuota(shop: Shop, transaction?: Transaction): Promise<OfferQuota> {
  const settings = await getOfferSettings(transaction);
  const perMonth = shop.offersPerMonth ?? settings.perMonth;
  const perDay = shop.offersPerDay ?? settings.perDay;
  const now = Date.now();
  const recent = await Notification.findAll({
    attributes: ['createdAt'],
    where: {
      shopId: shop.id,
      isAutomatic: false,
      isExtra: false,
      createdAt: { [Op.gt]: new Date(now - MONTH_DAYS * DAY_MS) },
    },
    order: [['createdAt', 'DESC']],
    transaction,
  });
  const todayStart = indianDayStart(now);
  const usedMonth = recent.length;
  const usedToday = recent.filter((n) => n.createdAt.getTime() >= todayStart).length;
  const stopped = shop.offersStopped;
  const unlimited = settings.unlimited || shop.offersUnlimited;
  const withinLimits = unlimited || (usedMonth < perMonth && usedToday < perDay);
  const canSend = !stopped && (withinLimits || shop.extraOffers > 0);

  let nextAt: Date | null = null;
  if (!canSend && !stopped && perMonth > 0 && perDay > 0) {
    // A slot opens when the oldest offer that fills the 30 days gets older than 30 days.
    const monthFree = usedMonth >= perMonth ? recent[perMonth - 1]!.createdAt.getTime() + MONTH_DAYS * DAY_MS : 0;
    const dayFree = usedToday >= perDay ? todayStart + DAY_MS : 0;
    nextAt = new Date(Math.max(monthFree, dayFree));
  }
  return {
    stopped,
    unlimited,
    perMonth,
    perDay,
    usedMonth,
    usedToday,
    extra: shop.extraOffers,
    canSend,
    nextAt,
  };
}

export interface OfferInput {
  title: string;
  body: string;
  imageUrl: string | null;
  audience: 'all' | 'inactive' | 'one_away';
  days: number;
}

export const toAudience = (
  shopId: string,
  { audience, days }: Pick<OfferInput, 'audience' | 'days'>,
): Audience => ({
  shopId,
  audience,
  audienceDays: audience === 'inactive' ? days : null,
  customerId: null,
});

function limitError(quota: OfferQuota): AppError {
  if (quota.stopped) {
    return new AppError(403, 'OFFERS_STOPPED', 'Offers are turned off for your shop. Please contact AddaPass.');
  }
  const message =
    quota.usedMonth >= quota.perMonth
      ? `You can send ${quota.perMonth} offer${quota.perMonth === 1 ? '' : 's'} in ${MONTH_DAYS} days.`
      : `You can send ${quota.perDay} offer${quota.perDay === 1 ? '' : 's'} a day.`;
  return new AppError(429, 'OFFER_LIMIT', message);
}

/** Saves an offer. The background sender delivers it after this returns. */
export async function createOffer(shop: Shop, input: OfferInput): Promise<OfferQuota> {
  await requirePlan(shop);
  const quota = await sequelize.transaction(async (transaction) => {
    // Locking the shop stops two offers sent at once from both using the last free slot.
    const locked = await Shop.findByPk(shop.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
      rejectOnEmpty: true,
    });
    const before = await getQuota(locked, transaction);
    if (!before.canSend) throw limitError(before);

    const audience = toAudience(shop.id, input);
    if ((await countAudience(audience, transaction)).reachable === 0) {
      throw new AppError(400, 'NO_RECEIVERS', 'No customer in this group has notifications on.');
    }
    // Over the limits only an extra offer from the admin helps.
    const isExtra =
      !before.unlimited && (before.usedMonth >= before.perMonth || before.usedToday >= before.perDay);
    if (isExtra) await locked.decrement('extraOffers', { by: 1, transaction });
    const { title, body, imageUrl } = input;
    const offer = await Notification.create(
      { ...audience, title, body, imageUrl, isExtra },
      { transaction },
    );
    await saveRecipients(offer.id, audience, transaction);
    await locked.reload({ transaction });
    return getQuota(locked, transaction);
  });
  wakeSender();
  return quota;
}
