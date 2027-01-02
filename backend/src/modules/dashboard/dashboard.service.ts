import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { TODAY_START_SQL } from '../../utils/indian-time';
import { containsPattern } from '../../utils/like';
import { branchSql } from '../branches/branch.service';
import { ONE_AWAY_SQL, REWARD_READY_SQL } from '../visits/reward-steps';

export interface TodayStats {
  visits: number;
  newCustomers: number;
  redemptions: number;
}

/**
 * A new customer belongs to the branch of the first visit. One who only joined, from the poster,
 * has no branch yet and is in the numbers of all branches only.
 */
export const firstVisitSql = (branchId: string | null | undefined): string =>
  branchId === undefined
    ? ''
    : `AND EXISTS (
         SELECT 1 FROM (
           SELECT v.branch_id FROM visits v
           WHERE v.shop_id = m.shop_id AND v.customer_id = m.customer_id
           ORDER BY v.created_at, v.id LIMIT 1
         ) first WHERE true ${branchSql('first.branch_id', branchId)}
       )`;

/** Numbers since midnight in India, of one branch or of all (undefined). */
export async function getToday(shopId: string, branchId?: string | null): Promise<TodayStats> {
  const [row] = await sequelize.query<TodayStats>(
    `SELECT
       (SELECT count(*)::int FROM visits
        WHERE shop_id = :shopId AND created_at >= ${TODAY_START_SQL} ${branchSql('branch_id', branchId)}) AS visits,
       (SELECT count(*)::int FROM memberships m
        WHERE m.shop_id = :shopId AND m.joined_at >= ${TODAY_START_SQL} ${firstVisitSql(branchId)}) AS "newCustomers",
       (SELECT count(*)::int FROM redemptions
        WHERE shop_id = :shopId AND status <> 'active'
          AND COALESCE(given_at, created_at) >= ${TODAY_START_SQL}
          ${branchSql('branch_id', branchId)}) AS redemptions`,
    { replacements: { shopId, branchId: branchId ?? null }, type: QueryTypes.SELECT },
  );
  return row!;
}

export interface ShopCustomer {
  id: string;
  name: string;
  phone: string;
  count: number;
  totalVisits: number;
  totalRedeemed: number;
  lastVisitAt: Date | null;
  joinedAt: Date;
}

const CUSTOMERS = `
  FROM memberships m
  JOIN customers c ON c.id = m.customer_id
  JOIN shops s ON s.id = m.shop_id
  WHERE m.shop_id = :shopId`;

const COLUMNS = `
  c.id, c.name, c.phone,
  LEAST(m.current_count, s.visits_required) AS count,
  m.total_visits AS "totalVisits", m.total_redeemed AS "totalRedeemed",
  m.last_visit_at AS "lastVisitAt", m.joined_at AS "joinedAt",
  m.last_reward_visits AS "takenUpTo"`;

export const CUSTOMER_FILTERS = ['all', 'ready', 'one_away', 'inactive', 'free_item'] as const;
export const CUSTOMER_SORTS = ['recent', 'visits', 'name'] as const;

const FILTER_SQL: Record<(typeof CUSTOMER_FILTERS)[number], string> = {
  all: '',
  ready: `AND ${REWARD_READY_SQL}`,
  one_away: `AND ${ONE_AWAY_SQL}`,
  inactive: "AND m.last_visit_at < now() - interval '15 days'",
  // Got at least one. A ticket that the shop has not given yet does not count.
  free_item: `AND EXISTS (SELECT 1 FROM redemptions r
                          WHERE r.shop_id = m.shop_id AND r.customer_id = m.customer_id
                            AND r.status <> 'active')`,
};

// The id makes the order fixed, so nobody is skipped or repeated between pages.
const ORDER_SQL: Record<(typeof CUSTOMER_SORTS)[number], string> = {
  recent: 'ORDER BY m.last_visit_at DESC NULLS LAST, c.id',
  visits: 'ORDER BY m.total_visits DESC, c.id',
  name: 'ORDER BY lower(c.name), c.id',
};

export const CUSTOMERS_PER_PAGE = 20;

export interface CustomerQuery {
  search: string;
  filter: (typeof CUSTOMER_FILTERS)[number];
  sort: (typeof CUSTOMER_SORTS)[number];
  page: number;
}

/** One page of this shop's customers. */
export async function searchCustomers(
  shopId: string,
  { search, filter, sort, page }: CustomerQuery,
): Promise<{ customers: ShopCustomer[]; total: number }> {
  const where = `${CUSTOMERS} AND (c.name ILIKE :pattern OR c.phone LIKE :pattern) ${FILTER_SQL[filter]}`;
  const pattern = containsPattern(search);
  const [customers, [count]] = await Promise.all([
    sequelize.query<ShopCustomer>(`SELECT ${COLUMNS} ${where} ${ORDER_SQL[sort]} LIMIT :limit OFFSET :offset`, {
      replacements: {
        shopId,
        pattern,
        limit: CUSTOMERS_PER_PAGE,
        offset: (page - 1) * CUSTOMERS_PER_PAGE,
      },
      type: QueryTypes.SELECT,
    }),
    sequelize.query<{ total: number }>(`SELECT count(*)::int AS total ${where}`, {
      replacements: { shopId, pattern },
      type: QueryTypes.SELECT,
    }),
  ]);
  return { customers, total: count!.total };
}

export const listAllCustomers = (shopId: string): Promise<ShopCustomer[]> =>
  sequelize.query<ShopCustomer>(`SELECT ${COLUMNS} ${CUSTOMERS} ${ORDER_SQL.recent}`, {
    replacements: { shopId },
    type: QueryTypes.SELECT,
  });
