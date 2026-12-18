import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';

interface Results {
  sent: number;
  opened: number;
  /** Visits within 48 hours of opening */
  visits: number;
}

export interface SentOffer extends Results {
  id: string;
  title: string;
  body: string;
  status: string;
  createdAt: Date;
}

const VISITS = '(SELECT count(*)::int FROM visits v WHERE v.notification_id = n.id)';
const LATEST = 50;

/** The latest offers one by one; reward alerts and "We miss you" alerts each added up. */
export async function getHistory(
  shopId: string,
): Promise<{ offers: SentOffer[]; automatic: Results; comeback: Results }> {
  const total = (condition: string) =>
    sequelize.query<Results>(
      `SELECT COALESCE(sum(n.sent_count), 0)::int AS sent,
              COALESCE(sum(n.opened_count), 0)::int AS opened,
              COALESCE(sum(${VISITS}), 0)::int AS visits
       FROM notifications n
       WHERE n.shop_id = :shopId AND n.is_automatic AND ${condition}`,
      { replacements: { shopId }, type: QueryTypes.SELECT },
    );
  const [offers, [automatic], [comeback]] = await Promise.all([
    sequelize.query<SentOffer>(
      `SELECT n.id, n.title, n.body, n.status, n.created_at AS "createdAt",
              n.sent_count AS sent, n.opened_count AS opened, ${VISITS} AS visits
       FROM notifications n
       WHERE n.shop_id = :shopId AND NOT n.is_automatic
       ORDER BY n.created_at DESC LIMIT ${LATEST}`,
      { replacements: { shopId }, type: QueryTypes.SELECT },
    ),
    total(`n.audience <> 'comeback'`),
    total(`n.audience = 'comeback'`),
  ]);
  return { offers, automatic: automatic!, comeback: comeback! };
}
