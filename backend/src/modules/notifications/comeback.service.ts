import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { PLAN_STATUS_SQL, requirePlan } from '../billing/subscription.service';
import { Shop } from '../shops/shop.model';
import { Membership } from '../visits/membership.model';
import { HAS_PUSH } from './audience.service';
import { Notification } from './notification.model';
import { wakeSender } from './sender.service';

/**
 * "We miss you" alerts. The owner turns them on once with a number of days. Each customer who
 * has not come for that long gets one alert, once per absence: after a new visit, the next
 * long absence gets one again. They go out between 10 am and 8 pm in India, and do not count
 * against the offer limits.
 */

export const COMEBACK_DAY_CHOICES = [7, 14, 21, 30] as const;
export const DEFAULT_COMEBACK_TITLE = 'We miss you! 👋';
export const defaultComebackBody = (shopName: string) =>
  `It's been a while. Come back to ${shopName} soon, your card is waiting.`;

const CHECK_EVERY_MS = 10 * 60_000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
/** Hours in India when the alerts go out: from 10:00 up to 20:00. */
const SEND_FROM_HOUR = 10;
const SEND_UNTIL_HOUR = 20;

export interface ComebackSettings {
  /** Null: off */
  days: number | null;
  title: string;
  body: string;
}

export const getComeback = (shop: Shop): ComebackSettings => ({
  days: shop.comebackDays,
  title: shop.comebackTitle ?? DEFAULT_COMEBACK_TITLE,
  body: shop.comebackBody ?? defaultComebackBody(shop.name),
});

export async function saveComeback(shop: Shop, input: ComebackSettings): Promise<ComebackSettings> {
  // Turning them off is always allowed; turning them on is a paid feature like offers.
  if (input.days !== null) await requirePlan(shop);
  await shop.update({ comebackDays: input.days, comebackTitle: input.title, comebackBody: input.body });
  return getComeback(shop);
}

/** Away for the shop's number of days, and no alert yet since the last visit. */
const DUE_SQL = `
  NOT m.notifications_off
  AND COALESCE(m.last_visit_at, m.joined_at) < now() - make_interval(days => s.comeback_days)
  AND (m.comeback_sent_at IS NULL OR m.comeback_sent_at < COALESCE(m.last_visit_at, m.joined_at))
  AND ${HAS_PUSH}`;

/** How many customers would get one now, for the owner's page. */
export async function countDue(shop: Shop, days: number): Promise<number> {
  const [row] = await sequelize.query<{ due: number }>(
    `SELECT count(*)::int AS due
     FROM memberships m JOIN (SELECT :shopId::uuid AS id, :days::int AS comeback_days) s ON TRUE
     WHERE m.shop_id = :shopId AND ${DUE_SQL}`,
    { replacements: { shopId: shop.id, days }, type: QueryTypes.SELECT },
  );
  return row!.due;
}

/** Queues one alert per shop for everyone who is due. Returns how many customers were queued. */
export async function queueComebacks(): Promise<number> {
  const shops = await sequelize.query<{ id: string }>(
    `SELECT s.id FROM shops s
     WHERE s.comeback_days IS NOT NULL AND NOT s.offers_stopped AND s.turned_off_at IS NULL
       AND ${PLAN_STATUS_SQL} <> 'stopped'`,
    { type: QueryTypes.SELECT },
  );
  let queued = 0;
  for (const { id } of shops) {
    queued += await sequelize.transaction(async (transaction) => {
      // The lock makes a second run wait, and then it finds nobody due.
      const shop = await Shop.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!shop?.comebackDays) return 0;
      const due = await sequelize.query<{ id: string }>(
        `SELECT m.id FROM memberships m JOIN shops s ON s.id = m.shop_id
         WHERE m.shop_id = :shopId AND ${DUE_SQL}`,
        { replacements: { shopId: id }, type: QueryTypes.SELECT, transaction },
      );
      if (due.length === 0) return 0;

      const { title, body } = getComeback(shop);
      const notification = await Notification.create(
        { shopId: id, audience: 'comeback', audienceDays: shop.comebackDays, title, body, isAutomatic: true },
        { transaction },
      );
      await Membership.update(
        { comebackSentAt: notification.createdAt, comebackNotificationId: notification.id },
        { where: { id: due.map((m) => m.id) }, transaction },
      );
      return due.length;
    });
  }
  if (queued > 0) wakeSender();
  return queued;
}

const isSendingHour = (now = Date.now()) => {
  const hour = new Date(now + INDIA_OFFSET_MS).getUTCHours();
  return hour >= SEND_FROM_HOUR && hour < SEND_UNTIL_HOUR;
};

let timer: NodeJS.Timeout | undefined;
let running = false;

async function check(): Promise<void> {
  if (running || !isSendingHour()) return;
  running = true;
  try {
    await queueComebacks();
  } catch (err) {
    console.error('"We miss you" alerts failed:', err);
  }
  running = false;
}

/** Looks for customers who are due every 10 minutes. One server process should run this. */
export function startComebacks(): void {
  timer ??= setInterval(() => void check(), CHECK_EVERY_MS);
  void check();
}

export function stopComebacks(): void {
  clearInterval(timer);
  timer = undefined;
}
