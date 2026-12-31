import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { logAction } from '../billing/admin-billing.service';
import type { ExpenseInput, ReportQuery } from './finance.validation';

/** Razorpay keeps 2% + 18% GST of every online payment. */
export const GATEWAY_FEE_PERCENT = 2.36;

/** All money is in rupees, with paise. */
export interface Money {
  /** Money that shops paid */
  received: number;
  payments: number;
  sms: number;
  smsCost: number;
  gatewayFee: number;
  /** Costs the admin typed in, like the server. They belong to no shop. */
  other: number;
  /** received minus all costs. Below 0 is a loss. */
  profit: number;
}

export interface PeriodRow extends Money {
  /** A day "2026-12-31", or the first day of a month */
  start: string;
}

export interface ShopRow extends Money {
  /** null: SMS that belong to no shop, see `without` */
  shopId: string | null;
  shopName: string | null;
  logoUrl: string | null;
  /** owner: new owners signing up. customer: logins on My cards, and SMS of deleted shops. */
  without: 'owner' | 'customer' | null;
}

/**
 * Every payment, SMS and other cost as one row. Money counts on the day it came or was spent, in
 * India. A recharge of the SMS wallet is not a cost here: its SMS are, when they are sent.
 * An owner's SMS counts for the owner's shop, as in Settings → Login codes sent.
 */
const EVENTS = `
  WITH span AS (
    SELECT CAST(:from AS date)::timestamp AT TIME ZONE 'Asia/Kolkata' AS starts,
           CAST(:to AS date)::timestamp AT TIME ZONE 'Asia/Kolkata' AS ends
  ), everything AS (
    SELECT (p.paid_at AT TIME ZONE 'Asia/Kolkata')::date AS day, p.shop_id AS shop, NULL::text AS without,
           p.amount::numeric AS received, 1 AS payments, 0 AS sms, 0::numeric AS sms_cost,
           CASE WHEN p.method = 'online' THEN round(p.amount * ${GATEWAY_FEE_PERCENT} / 100, 2) ELSE 0 END AS fee,
           0::numeric AS other
    FROM payments p, span
    WHERE p.status = 'paid' AND p.amount > 0 AND p.paid_at >= span.starts AND p.paid_at < span.ends
    UNION ALL
    SELECT day, shop, CASE WHEN shop IS NULL THEN purpose END, 0, 0, 1, cost, 0, 0
    FROM (
      SELECT (x.created_at AT TIME ZONE 'Asia/Kolkata')::date AS day, x.purpose, COALESCE(x.cost, 0) AS cost,
             COALESCE(x.shop_id, (SELECT s.id FROM owners o JOIN shops s ON s.owner_id = o.id
                                  WHERE x.purpose = 'owner' AND o.phone = x.phone
                                  ORDER BY s.created_at LIMIT 1)) AS shop
      FROM otp_sends x, span
      WHERE x.is_sms AND x.created_at >= span.starts AND x.created_at < span.ends
    ) codes
    UNION ALL
    SELECT spent_on, NULL, NULL, 0, 0, 0, 0, 0, amount
    FROM expenses
    WHERE kind = 'other' AND spent_on >= CAST(:from AS date) AND spent_on < CAST(:to AS date)
  ), e AS (
    SELECT * FROM everything WHERE CAST(:shopId AS uuid) IS NULL OR shop = CAST(:shopId AS uuid)
  )`;

const SUMS = `
  COALESCE(sum(received), 0)::float8 AS received, COALESCE(sum(payments), 0)::int AS payments,
  COALESCE(sum(sms), 0)::int AS sms, round(COALESCE(sum(sms_cost), 0), 2)::float8 AS "smsCost",
  COALESCE(sum(fee), 0)::float8 AS "gatewayFee", COALESCE(sum(other), 0)::float8 AS other,
  round(COALESCE(sum(received - sms_cost - fee - other), 0), 2)::float8 AS profit`;

/** The first day of the period and the first day after it. */
function spanOf(period: ReportQuery['period'], date: string): { from: string; to: string } {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const at = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  switch (period) {
    case 'day':
      return { from: date, to: at(year, month, day + 1) };
    case 'month':
      return { from: at(year, month, 1), to: at(year, month + 1, 1) };
    case 'year':
      return { from: at(year, 1, 1), to: at(year + 1, 1, 1) };
    case 'all':
      return { from: '2000-01-01', to: '2200-01-01' };
  }
}

/** Profit or loss of a period: in total, per day (or month), and per shop. */
export async function getReport({ period, date, shopId }: ReportQuery) {
  const options = {
    replacements: { ...spanOf(period, date), shopId: shopId ?? null },
    type: QueryTypes.SELECT,
  } as const;
  const unit = period === 'month' ? 'day' : 'month';
  const [[total], rows, shops] = await Promise.all([
    sequelize.query<Money>(`${EVENTS} SELECT ${SUMS} FROM e`, options),
    period === 'day'
      ? []
      : sequelize.query<PeriodRow>(
          `${EVENTS} SELECT to_char(date_trunc('${unit}', day::timestamp), 'YYYY-MM-DD') AS start, ${SUMS}
           FROM e GROUP BY 1 ORDER BY 1 DESC`,
          options,
        ),
    sequelize.query<ShopRow>(
      `${EVENTS} SELECT e.shop AS "shopId", s.name AS "shopName", s.logo_url AS "logoUrl", e.without, ${SUMS}
       FROM e LEFT JOIN shops s ON s.id = e.shop
       WHERE e.shop IS NOT NULL OR e.without IS NOT NULL
       GROUP BY e.shop, s.name, s.logo_url, e.without
       ORDER BY e.shop IS NULL, sum(received - sms_cost - fee) DESC, s.name`,
      options,
    ),
  ]);
  return { total: total!, rows, shops };
}

export interface Expense {
  id: string;
  kind: 'recharge' | 'other';
  amount: number;
  spentOn: string;
  note: string | null;
  isAutomatic: boolean;
}

/** Money put into the SMS wallet, what the SMS used, and the newest costs. */
export async function getCosts() {
  const select = { type: QueryTypes.SELECT } as const;
  const [[sums], expenses] = await Promise.all([
    sequelize.query<{ recharged: number; smsCost: number }>(
      `SELECT (SELECT COALESCE(sum(amount), 0) FROM expenses WHERE kind = 'recharge')::float8 AS recharged,
              (SELECT round(COALESCE(sum(cost), 0), 2) FROM otp_sends WHERE is_sms)::float8 AS "smsCost"`,
      select,
    ),
    sequelize.query<Expense>(
      `SELECT id, kind, amount::float8 AS amount, to_char(spent_on, 'YYYY-MM-DD') AS "spentOn", note,
              is_automatic AS "isAutomatic"
       FROM expenses ORDER BY spent_on DESC, created_at DESC LIMIT 200`,
      select,
    ),
  ]);
  return { ...sums!, expenses };
}

const KIND_NAMES = { recharge: 'SMS recharge', other: 'cost' };

export async function addExpense(input: ExpenseInput): Promise<void> {
  await sequelize.query(
    `INSERT INTO expenses (kind, amount, spent_on, note) VALUES (:kind, :amount, :spentOn, :note)`,
    { replacements: { ...input } },
  );
  await logAction(null, `Added a ${KIND_NAMES[input.kind]} of ₹${input.amount}${input.note ? `: ${input.note}` : ''}`);
}

export async function deleteExpense(id: string): Promise<void> {
  const [gone] = await sequelize.query<{ kind: Expense['kind']; amount: number }>(
    'DELETE FROM expenses WHERE id = :id RETURNING kind, amount::float8 AS amount',
    { replacements: { id }, type: QueryTypes.SELECT },
  );
  if (!gone) throw new AppError(404, 'NOT_THERE', 'This was deleted already.');
  await logAction(null, `Deleted a ${KIND_NAMES[gone.kind]} of ₹${gone.amount}`);
}
