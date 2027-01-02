import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { containsPattern } from '../../utils/like';
import { logAction } from '../billing/admin-billing.service';
import { PLAN_STATUS_SQL, type PlanStatus } from '../billing/subscription.service';
import { Shop } from '../shops/shop.model';
import { shopImages } from '../shops/shop.service';
import { deleteUnusedImages } from '../uploads/upload.service';
import { REWARD_READY_SQL, type RewardStep } from '../visits/reward-steps';

export interface ShopSummary {
  id: string;
  name: string;
  logoUrl: string | null;
  ownerName: string;
  ownerPhone: string;
  createdAt: Date;
  members: number;
  visits: number;
  /** Free items that the shop gave */
  given: number;
  lastVisitAt: Date | null;
  planStatus: PlanStatus;
  planEndsAt: Date;
  /** When the admin turned the shop off; null: on */
  turnedOffAt: Date | null;
}

export interface ShopDetails extends ShopSummary {
  phone: string | null;
  mapsUrl: string | null;
  rewardText: string;
  visitsRequired: number;
  extraRewards: RewardStep[];
  /** Days to fill the card. Null: no limit. */
  rewardDays: number | null;
  visitGapMinutes: number;
  redeemMode: string;
  /** 'both': it depends on the branch. */
  visitMode: string;
  ownerSince: Date;
  /** Customers whose card is full */
  ready: number;
  /** Tickets that customers took and the shop has not marked as given */
  waiting: number;
  offers: number;
  counterPhones: number;
  /** Branches that are open, with the first one */
  branches: number;
  maxBranches: number;
  maxCounters: number;
  extraCounters: number;
  countChanges: number;
  ownerId: string;
  /** Phones where the owner is logged in */
  ownerLogins: number;
  turnedOffReason: string | null;
}

export const SHOPS_PER_PAGE = 20;
/** Also written on the page: "No visit in 7 days". */
const QUIET = "(v.last_visit_at IS NULL OR v.last_visit_at < now() - interval '7 days')";

export const SHOP_FILTERS = ['all', 'active', 'quiet', 'trial', 'paid', 'due', 'stopped', 'off'] as const;
export const SHOP_SORTS = ['newest', 'members', 'visits', 'given', 'recent', 'name'] as const;

const FILTER_SQL: Record<(typeof SHOP_FILTERS)[number], string> = {
  all: '',
  active: `AND NOT ${QUIET}`,
  quiet: `AND ${QUIET}`,
  trial: `AND ${PLAN_STATUS_SQL} = 'trial'`,
  paid: `AND ${PLAN_STATUS_SQL} = 'active'`,
  due: `AND ${PLAN_STATUS_SQL} = 'due'`,
  stopped: `AND ${PLAN_STATUS_SQL} = 'stopped'`,
  off: 'AND s.turned_off_at IS NOT NULL',
};

const ORDER_SQL: Record<(typeof SHOP_SORTS)[number], string> = {
  newest: 's.created_at DESC',
  members: 'members DESC',
  visits: 'visits DESC',
  given: 'given DESC',
  recent: 'v.last_visit_at DESC NULLS LAST',
  name: 'lower(s.name)',
};

// Visits are counted from the visits themselves and not from the totals on the cards, so a wrong
// total would show up here. Old tickets ("expired") were given too, as on the owner's dashboard.
const FROM = `
  FROM shops s
  JOIN owners o ON o.id = s.owner_id
  LEFT JOIN (
    SELECT shop_id, count(*)::int AS member_count FROM memberships GROUP BY shop_id
  ) m ON m.shop_id = s.id
  LEFT JOIN (
    SELECT shop_id, count(*)::int AS visit_count, max(created_at) AS last_visit_at
    FROM visits GROUP BY shop_id
  ) v ON v.shop_id = s.id
  LEFT JOIN (
    SELECT shop_id,
           count(*) FILTER (WHERE status <> 'active')::int AS given_count,
           count(*) FILTER (WHERE status = 'active')::int AS waiting_count
    FROM redemptions GROUP BY shop_id
  ) r ON r.shop_id = s.id`;

// Columns are listed one by one so qr_secret can never slip in.
const COLUMNS = `
  s.id, s.name, s.logo_url AS "logoUrl", s.created_at AS "createdAt",
  o.name AS "ownerName", o.phone AS "ownerPhone",
  COALESCE(m.member_count, 0) AS members, COALESCE(v.visit_count, 0) AS visits,
  COALESCE(r.given_count, 0) AS given, v.last_visit_at AS "lastVisitAt",
  ${PLAN_STATUS_SQL} AS "planStatus", s.plan_ends_at AS "planEndsAt", s.turned_off_at AS "turnedOffAt"`;

export interface ShopQuery {
  search: string;
  filter: (typeof SHOP_FILTERS)[number];
  sort: (typeof SHOP_SORTS)[number];
  page: number;
}

export async function listShops({ search, filter, sort, page }: ShopQuery) {
  const where = `${FROM}
    WHERE (s.name ILIKE :pattern OR o.name ILIKE :pattern OR o.phone LIKE :pattern
           OR s.phone LIKE :pattern) ${FILTER_SQL[filter]}`;
  const replacements = {
    pattern: containsPattern(search),
    limit: SHOPS_PER_PAGE,
    offset: (page - 1) * SHOPS_PER_PAGE,
  };
  const [shops, [count]] = await Promise.all([
    sequelize.query<ShopSummary>(
      `SELECT ${COLUMNS} ${where} ORDER BY ${ORDER_SQL[sort]}, s.id LIMIT :limit OFFSET :offset`,
      { replacements, type: QueryTypes.SELECT },
    ),
    sequelize.query<{ total: number }>(`SELECT count(*)::int AS total ${where}`, {
      replacements,
      type: QueryTypes.SELECT,
    }),
  ]);
  return { shops, total: count!.total, pageSize: SHOPS_PER_PAGE };
}

export async function getShopDetails(shopId: string): Promise<ShopDetails> {
  const [shop] = await sequelize.query<ShopDetails>(
    `SELECT ${COLUMNS}, s.phone, s.maps_url AS "mapsUrl", s.reward_text AS "rewardText",
            s.visits_required AS "visitsRequired", s.extra_rewards AS "extraRewards",
            s.reward_days AS "rewardDays", s.visit_gap_minutes AS "visitGapMinutes",
            s.redeem_mode AS "redeemMode",
            CASE WHEN EXISTS (SELECT 1 FROM branches b WHERE b.shop_id = s.id AND b.closed_at IS NULL
                              AND b.visit_mode <> s.visit_mode)
                 THEN 'both' ELSE s.visit_mode END AS "visitMode", o.created_at AS "ownerSince",
            COALESCE(r.waiting_count, 0) AS waiting,
            (SELECT count(*)::int FROM memberships m
             WHERE m.shop_id = s.id AND ${REWARD_READY_SQL}) AS ready,
            (SELECT count(*)::int FROM notifications n
             WHERE n.shop_id = s.id AND NOT n.is_automatic) AS offers,
            (SELECT count(*)::int FROM counter_devices d
             WHERE d.shop_id = s.id AND d.revoked_at IS NULL) AS "counterPhones",
            s.max_branches AS "maxBranches", s.max_counters AS "maxCounters",
            s.extra_counters AS "extraCounters",
            (s.main_branch_closed_at IS NULL)::int + (SELECT count(*)::int FROM branches b
                 WHERE b.shop_id = s.id AND b.closed_at IS NULL) AS branches,
            (SELECT count(*)::int FROM count_adjustments a WHERE a.shop_id = s.id) AS "countChanges",
            o.id AS "ownerId", s.turned_off_reason AS "turnedOffReason",
            (SELECT count(*)::int FROM owner_sessions os
             WHERE os.owner_id = o.id AND os.expires_at > now()) AS "ownerLogins"
     ${FROM} WHERE s.id = :shopId`,
    { replacements: { shopId }, type: QueryTypes.SELECT },
  );
  if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
  return shop;
}

/**
 * Turns a shop off or on again (user request, 2026-12-22: a shop that should not be on AddaPass).
 * Nothing is deleted. While it is off, the owner app shows only that, the counter shows no QR,
 * scans, joining, tickets and the customers' cards of this shop act as if it did not exist, and no
 * alert or offer goes out.
 */
export async function setTurnedOff(shopId: string, reason: string | null): Promise<void> {
  const [changed] = await Shop.update(
    reason === null
      ? { turnedOffAt: null, turnedOffReason: null }
      : { turnedOffAt: new Date(), turnedOffReason: reason },
    { where: { id: shopId } },
  );
  if (changed === 0) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
}

/**
 * Tables that keep a shop from being deleted, in the order they can be emptied. The other tables of
 * a shop (counter phones, branches, visit requests, bill QRs, unused scans) go with it by themselves.
 */
const SHOP_TABLES = [
  'visits',
  'redemptions',
  'count_adjustments',
  'memberships',
  'notifications',
  'payments',
  'admin_actions',
];

/**
 * Deletes a shop with everything in it, for good (user request, 2026-12-31: shops that friends made
 * to try the app). The owner's login and the customers stay: customers can have cards of other
 * shops, and the owner can make a new shop. A shop that paid real money is not deleted.
 */
export async function deleteShop(shopId: string): Promise<void> {
  const images = await sequelize.transaction(async (transaction) => {
    // The lock makes a visit or a payment that comes at the same moment wait, and then fail.
    const shop = await Shop.findByPk(shopId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!shop) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');

    const options = { replacements: { shopId }, type: QueryTypes.SELECT, transaction } as const;
    const paid = await sequelize.query(
      `SELECT 1 FROM payments WHERE shop_id = :shopId AND status = 'paid' AND amount > 0 LIMIT 1`,
      options,
    );
    if (paid.length > 0) {
      throw new AppError(
        409,
        'SHOP_HAS_PAID',
        'This shop has paid, so its payments must be kept. Turn it off instead. If the payment was only a test, cancel it first.',
      );
    }
    const offers = await sequelize.query<{ url: string }>(
      `SELECT DISTINCT image_url AS url FROM notifications
       WHERE shop_id = :shopId AND image_url IS NOT NULL`,
      options,
    );

    for (const table of SHOP_TABLES) {
      await sequelize.query(`DELETE FROM ${table} WHERE shop_id = :shopId`, {
        replacements: { shopId },
        transaction,
      });
    }
    await shop.destroy({ transaction });
    await logAction(null, `Deleted the shop ${shop.name}`, transaction);
    return [...shopImages(shop), ...offers.map((offer) => offer.url)];
  });
  await deleteUnusedImages(images);
}
