import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';

/**
 * The owner's numbers for any time (user request, 2026-12-21): today, one past day, or the last
 * 7, 14 or 30 days, next to the same length of time just before. Days start at midnight in India.
 */
export type StatsPeriod = { kind: 'day'; date: string } | { kind: 'last'; days: 7 | 14 | 30 };

export interface PeriodNumbers {
  visits: number;
  newCustomers: number;
  /** Free items given */
  redemptions: number;
  /** Customers who joined before this time and visited in it. */
  cameBack: number;
}

export interface ShopStats {
  /** India dates, both included. */
  from: string;
  to: string;
  days: number;
  current: PeriodNumbers;
  /** The same length of time just before. */
  previous: PeriodNumbers;
  /** Visits per hour of the day (0 to 23), over the whole time. */
  hours: { hour: number; visits: number }[];
  /** Visits per day. Only for more than one day. */
  perDay: { day: string; visits: number }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_MS = 5.5 * 60 * 60 * 1000;

/** Today's date in India, e.g. "2026-12-21". */
export const indiaToday = (now = Date.now()) => new Date(now + INDIA_MS).toISOString().slice(0, 10);

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** The first day and how many days. */
function range(period: StatsPeriod): { from: string; days: number } {
  const today = indiaToday();
  if (period.kind === 'last') return { from: addDays(today, 1 - period.days), days: period.days };
  if (period.date > today) throw new AppError(400, 'FUTURE_DATE', 'Choose a day up to today.');
  return { from: period.date, days: 1 };
}

// :from and :days give the start and end in India time, as moments.
const START = `((:from)::date::timestamp AT TIME ZONE 'Asia/Kolkata')`;
const END = `(((:from)::date + (:days)::int)::timestamp AT TIME ZONE 'Asia/Kolkata')`;
const INDIA = (column: string) => `(${column} AT TIME ZONE 'Asia/Kolkata')`;

async function numbers(shopId: string, from: string, days: number): Promise<PeriodNumbers> {
  const [row] = await sequelize.query<PeriodNumbers>(
    `SELECT
       (SELECT count(*)::int FROM visits
        WHERE shop_id = :shopId AND created_at >= ${START} AND created_at < ${END}) AS visits,
       (SELECT count(*)::int FROM memberships
        WHERE shop_id = :shopId AND joined_at >= ${START} AND joined_at < ${END}) AS "newCustomers",
       (SELECT count(*)::int FROM redemptions
        WHERE shop_id = :shopId AND status <> 'active'
          AND COALESCE(given_at, created_at) >= ${START}
          AND COALESCE(given_at, created_at) < ${END}) AS redemptions,
       (SELECT count(DISTINCT v.customer_id)::int FROM visits v
        JOIN memberships m ON m.shop_id = v.shop_id AND m.customer_id = v.customer_id
        WHERE v.shop_id = :shopId AND v.created_at >= ${START} AND v.created_at < ${END}
          AND m.joined_at < ${START}) AS "cameBack"`,
    { replacements: { shopId, from, days }, type: QueryTypes.SELECT },
  );
  return row!;
}

export async function getStats(shopId: string, period: StatsPeriod): Promise<ShopStats> {
  const { from, days } = range(period);
  const replacements = { shopId, from, days };
  const [current, previous, hours, perDay] = await Promise.all([
    numbers(shopId, from, days),
    numbers(shopId, addDays(from, -days), days),
    sequelize.query<{ hour: number; visits: number }>(
      `SELECT h AS hour, count(v.id)::int AS visits
       FROM generate_series(0, 23) h
       LEFT JOIN visits v ON v.shop_id = :shopId AND v.created_at >= ${START} AND v.created_at < ${END}
         AND extract(hour FROM ${INDIA('v.created_at')}) = h
       GROUP BY h ORDER BY h`,
      { replacements, type: QueryTypes.SELECT },
    ),
    days === 1
      ? Promise.resolve([])
      : sequelize.query<{ day: string; visits: number }>(
          `SELECT to_char(d, 'YYYY-MM-DD') AS day, count(v.id)::int AS visits
           FROM generate_series((:from)::date, (:from)::date + (:days)::int - 1, interval '1 day') d
           LEFT JOIN visits v ON v.shop_id = :shopId AND v.created_at >= ${START} AND v.created_at < ${END}
             AND ${INDIA('v.created_at')}::date = d::date
           GROUP BY d ORDER BY d`,
          { replacements, type: QueryTypes.SELECT },
        ),
  ]);
  return { from, to: addDays(from, days - 1), days, current, previous, hours, perDay };
}
