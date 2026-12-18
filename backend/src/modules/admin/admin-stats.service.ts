import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { TODAY_START_SQL } from '../../utils/indian-time';

export interface Count {
  total: number;
  /** Since midnight in India */
  today: number;
}

const countRows = async (from: string, at = 'created_at'): Promise<Count> => {
  const [row] = await sequelize.query<Count>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE ${at} >= ${TODAY_START_SQL})::int AS today
     FROM ${from}`,
    { type: QueryTypes.SELECT },
  );
  return row!;
};

export async function getOverview() {
  const [shops, customers, visits, given] = await Promise.all([
    countRows('shops'),
    countRows('customers'),
    countRows('visits'),
    countRows("redemptions WHERE status <> 'active'", 'COALESCE(given_at, created_at)'),
  ]);
  return { shops, customers, visits, given };
}

export interface DayVisits {
  /** Example: "2026-12-18", the date in India */
  day: string;
  visits: number;
}

/** Visits on each of the last 30 days in India, in all shops or in one. Days without visits are 0. */
export const getDailyVisits = (shopId?: string): Promise<DayVisits[]> =>
  sequelize.query<DayVisits>(
    `WITH days AS (
       SELECT generate_series(0, 29) AS back, (now() AT TIME ZONE 'Asia/Kolkata')::date AS today
     ), counts AS (
       SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS day, count(*)::int AS visits
       FROM visits
       WHERE created_at >= ${TODAY_START_SQL} - interval '29 days'
         ${shopId ? 'AND shop_id = :shopId' : ''}
       GROUP BY 1
     )
     SELECT to_char(today - back, 'YYYY-MM-DD') AS day, COALESCE(visits, 0) AS visits
     FROM days LEFT JOIN counts ON counts.day = today - back
     ORDER BY back DESC`,
    { replacements: { shopId }, type: QueryTypes.SELECT },
  );
