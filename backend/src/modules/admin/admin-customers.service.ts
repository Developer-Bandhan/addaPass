import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { containsPattern } from '../../utils/like';

export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  createdAt: Date;
  shops: number;
  visits: number;
  given: number;
  lastVisitAt: Date | null;
}

export interface CustomerCard {
  shopId: string;
  shopName: string;
  logoUrl: string | null;
  rewardText: string;
  count: number;
  visitsRequired: number;
  totalVisits: number;
  totalRedeemed: number;
  lastVisitAt: Date | null;
  joinedAt: Date;
}

export const CUSTOMERS_PER_PAGE = 20;

const COLUMNS = `
  c.id, c.name, c.phone, c.created_at AS "createdAt",
  (SELECT count(*)::int FROM memberships m WHERE m.customer_id = c.id) AS shops,
  (SELECT count(*)::int FROM visits v WHERE v.customer_id = c.id) AS visits,
  (SELECT count(*)::int FROM redemptions r
   WHERE r.customer_id = c.id AND r.status <> 'active') AS given,
  (SELECT max(v.created_at) FROM visits v WHERE v.customer_id = c.id) AS "lastVisitAt"`;

export const CUSTOMER_FILTERS = ['all', 'free_item'] as const;

const FILTER_SQL: Record<(typeof CUSTOMER_FILTERS)[number], string> = {
  all: '',
  free_item: `AND EXISTS (SELECT 1 FROM redemptions r
                          WHERE r.customer_id = c.id AND r.status <> 'active')`,
};

export interface CustomerQuery {
  search: string;
  filter: (typeof CUSTOMER_FILTERS)[number];
  page: number;
}

/** All customers of all shops, the newest first. */
export async function listCustomers({ search, filter, page }: CustomerQuery) {
  const where = `FROM customers c
    WHERE (c.name ILIKE :pattern OR c.phone LIKE :pattern) ${FILTER_SQL[filter]}`;
  const replacements = {
    pattern: containsPattern(search),
    limit: CUSTOMERS_PER_PAGE,
    offset: (page - 1) * CUSTOMERS_PER_PAGE,
  };
  const [customers, [count]] = await Promise.all([
    sequelize.query<CustomerSummary>(
      `SELECT ${COLUMNS} ${where} ORDER BY c.created_at DESC, c.id LIMIT :limit OFFSET :offset`,
      { replacements, type: QueryTypes.SELECT },
    ),
    sequelize.query<{ total: number }>(`SELECT count(*)::int AS total ${where}`, {
      replacements,
      type: QueryTypes.SELECT,
    }),
  ]);
  return { customers, total: count!.total, pageSize: CUSTOMERS_PER_PAGE };
}

export async function getCustomerDetails(customerId: string) {
  const replacements = { customerId };
  const [[customer], cards] = await Promise.all([
    sequelize.query<CustomerSummary & { hasNotifications: boolean }>(
      `SELECT ${COLUMNS},
              EXISTS (SELECT 1 FROM push_subscriptions p
                      JOIN customer_devices d ON d.id = p.customer_device_id
                      WHERE d.customer_id = c.id) AS "hasNotifications"
       FROM customers c WHERE c.id = :customerId`,
      { replacements, type: QueryTypes.SELECT },
    ),
    sequelize.query<CustomerCard>(
      `SELECT s.id AS "shopId", s.name AS "shopName", s.logo_url AS "logoUrl",
              s.reward_text AS "rewardText", s.visits_required AS "visitsRequired",
              LEAST(m.current_count, s.visits_required) AS count,
              m.total_visits AS "totalVisits", m.total_redeemed AS "totalRedeemed",
              m.last_visit_at AS "lastVisitAt", m.joined_at AS "joinedAt"
       FROM memberships m JOIN shops s ON s.id = m.shop_id
       WHERE m.customer_id = :customerId
       ORDER BY m.last_visit_at DESC NULLS LAST, s.id`,
      { replacements, type: QueryTypes.SELECT },
    ),
  ]);
  if (!customer) throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
  return { customer, cards };
}
