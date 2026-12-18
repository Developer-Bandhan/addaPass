import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';

export const ACTIVITY_TYPES = ['visit', 'join', 'free_item', 'offer', 'count_change', 'shop', 'payment', 'admin'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface Activity {
  type: ActivityType;
  id: string;
  at: Date;
  /** null for changes by the admin that are not about one shop */
  shopId: string | null;
  shopName: string | null;
  customerId: string | null;
  customerName: string | null;
  /** Offer title, reason of a count change, or what the admin did */
  text: string | null;
  /** Count change: -1 or 1. Offer: how many phones got it. Payment: rupees. */
  amount: number | null;
  /** Free item: the customer has the ticket, but the shop has not given the item yet. */
  isWaiting: boolean;
}

export const ACTIVITY_PER_PAGE = 20;

interface Source {
  from: string;
  at: string;
  customer: string;
  shop?: string;
  text?: string;
  amount?: string;
  isWaiting?: string;
  where?: string;
}

const SOURCES: Record<ActivityType, Source> = {
  visit: { from: 'visits', at: 'x.created_at', customer: 'x.customer_id' },
  join: { from: 'memberships', at: 'x.joined_at', customer: 'x.customer_id' },
  free_item: {
    from: 'redemptions',
    at: 'COALESCE(x.given_at, x.created_at)',
    customer: 'x.customer_id',
    isWaiting: "x.status = 'active'",
  },
  offer: {
    from: 'notifications',
    at: 'x.created_at',
    customer: 'NULL::uuid',
    text: 'x.title',
    amount: 'x.sent_count',
    where: 'NOT x.is_automatic',
  },
  count_change: {
    from: 'count_adjustments',
    at: 'x.created_at',
    customer: 'x.customer_id',
    text: 'x.reason',
    amount: 'x.delta',
  },
  shop: { from: 'shops', at: 'x.created_at', customer: 'NULL::uuid', shop: 'x.id' },
  payment: {
    from: 'payments',
    at: 'x.paid_at',
    customer: 'NULL::uuid',
    amount: 'x.amount',
    where: "x.status = 'paid'",
  },
  admin: { from: 'admin_actions', at: 'x.created_at', customer: 'NULL::uuid', text: 'x.text' },
};

export interface ActivityQuery {
  shopId?: string | undefined;
  customerId?: string | undefined;
  type?: ActivityType | undefined;
  page: number;
}

/** Everything that happened, newest first: in all shops, in one shop, or with one customer. */
export async function listActivity({ shopId, customerId, type, page }: ActivityQuery) {
  const offset = (page - 1) * ACTIVITY_PER_PAGE;
  // Each part is cut off on its own first, so old rows are never put together and sorted.
  const part = (key: ActivityType) => {
    const s = SOURCES[key];
    const shop = s.shop ?? 'x.shop_id';
    const conditions = [
      s.where,
      shopId && `${shop} = :shopId`,
      customerId && `${s.customer} = :customerId`,
    ].filter(Boolean);
    return `(SELECT '${key}' AS type, x.id, ${s.at} AS at, ${shop} AS shop_id,
                    ${s.customer} AS customer_id, ${s.text ?? 'NULL'}::text AS text,
                    ${s.amount ?? 'NULL'}::int AS amount, ${s.isWaiting ?? 'false'} AS is_waiting
             FROM ${s.from} x ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
             ORDER BY ${s.at} DESC, x.id LIMIT :end)`;
  };
  const rows = await sequelize.query<Activity>(
    `SELECT e.type, e.id, e.at, e.shop_id AS "shopId", s.name AS "shopName",
            e.customer_id AS "customerId", c.name AS "customerName",
            e.text, e.amount, e.is_waiting AS "isWaiting"
     FROM (${(type ? [type] : ACTIVITY_TYPES).map(part).join(' UNION ALL ')}) e
     LEFT JOIN shops s ON s.id = e.shop_id
     LEFT JOIN customers c ON c.id = e.customer_id
     ORDER BY e.at DESC, e.id LIMIT :limit OFFSET :offset`,
    {
      replacements: {
        shopId,
        customerId,
        offset,
        limit: ACTIVITY_PER_PAGE + 1,
        end: offset + ACTIVITY_PER_PAGE + 1,
      },
      type: QueryTypes.SELECT,
    },
  );
  return { items: rows.slice(0, ACTIVITY_PER_PAGE), hasMore: rows.length > ACTIVITY_PER_PAGE };
}
