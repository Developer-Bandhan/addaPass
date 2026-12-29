import { QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { ONE_AWAY_SQL } from '../visits/reward-steps';
import type { PushTarget } from './push-client';

export interface Audience {
  /** The notification, for "comeback" */
  id?: string;
  shopId: string;
  audience: 'all' | 'inactive' | 'one_away' | 'member' | 'comeback';
  /** For "inactive" */
  audienceDays: number | null;
  /** For "member" */
  customerId: string | null;
}

const CONDITION: Record<Audience['audience'], string> = {
  all: 'TRUE',
  inactive: `COALESCE(m.last_visit_at, m.joined_at) < now() - make_interval(days => :audienceDays)`,
  one_away: ONE_AWAY_SQL,
  member: 'm.customer_id = :customerId',
  comeback: 'm.comeback_notification_id = :notificationId',
};

// Starting from memberships means that only members of this shop can ever be found.
// A shop the admin turned off reaches nobody.
const members = (audience: Audience) => `
  FROM memberships m
  JOIN shops s ON s.id = m.shop_id
  WHERE m.shop_id = :shopId AND s.turned_off_at IS NULL
    AND ${CONDITION[audience.audience]}`;

/** Gets messages on the phone: notifications are on, and this shop is not muted. */
export const GETS_PUSH = `NOT m.notifications_off AND EXISTS (
  SELECT 1 FROM push_subscriptions p
  JOIN customer_devices d ON d.id = p.customer_device_id
  WHERE d.customer_id = m.customer_id AND p.enabled)`;

const params = ({ id, shopId, audienceDays, customerId }: Audience) => ({
  shopId,
  audienceDays: audienceDays ?? 0,
  customerId,
  notificationId: id ?? null,
});

/** The members in the group, as a FROM ... WHERE for `m` (memberships), with its values. */
export const membersSql = (audience: Audience) => ({
  sql: members(audience),
  replacements: params(audience),
});

/** `members` are in the group. `reachable` are those who get it on the phone. */
export async function countAudience(
  audience: Audience,
  transaction?: Transaction,
): Promise<{ members: number; reachable: number }> {
  const [row] = await sequelize.query<{ members: number; reachable: number }>(
    `SELECT count(*)::int AS members, (count(*) FILTER (WHERE ${GETS_PUSH}))::int AS reachable
     ${members(audience)}`,
    { replacements: params(audience), type: QueryTypes.SELECT, transaction },
  );
  return row!;
}

const FIRST_ID = '00000000-0000-0000-0000-000000000000';

/** The next reachable customers after `cursor`, in a fixed order. */
export async function nextCustomers(
  audience: Audience,
  cursor: string | null,
  limit: number,
): Promise<string[]> {
  const rows = await sequelize.query<{ id: string }>(
    `SELECT m.customer_id AS id ${members(audience)}
       AND m.customer_id > :cursor AND ${GETS_PUSH}
     ORDER BY m.customer_id LIMIT :limit`,
    {
      replacements: { ...params(audience), cursor: cursor ?? FIRST_ID, limit },
      type: QueryTypes.SELECT,
    },
  );
  return rows.map((row) => row.id);
}

export type CustomerTarget = PushTarget & { id: string; customerId: string };

/** Every device with notifications on, for these customers. */
export const findTargets = (customerIds: string[]): Promise<CustomerTarget[]> =>
  sequelize.query<CustomerTarget>(
    `SELECT p.id, p.endpoint, p.p256dh, p.auth, d.customer_id AS "customerId"
     FROM push_subscriptions p
     JOIN customer_devices d ON d.id = p.customer_device_id
     WHERE d.customer_id IN (:customerIds) AND p.enabled`,
    { replacements: { customerIds }, type: QueryTypes.SELECT },
  );
