import { Router, type RequestHandler } from 'express';
import { QueryTypes } from 'sequelize';
import { z } from 'zod';
import { sequelize } from '../../database';
import { clientIp } from '../../utils/client-ip';
import { createLimiter } from '../../utils/rate-limit';

// Route templates only. IDs in customer, poster and QR URLs must never reach the table.
const pageSchema = z.enum([
  '/', '/contact', '/privacy', '/refund', '/status', '/terms',
  '/loyalty-card-for-cafes', '/loyalty-card-for-restaurants', '/loyalty-card-for-momo-stalls',
  '/paper-stamp-card-vs-digital', '/how-to-get-repeat-customers',
  '/c', '/c/free/[id]', '/c/offer/[id]', '/c/redeem/[id]',
  '/s/[id]', '/v/[id]', '/counter',
  '/owner', '/owner/app-settings', '/owner/customers', '/owner/free/[id]', '/owner/login',
  '/owner/offers', '/owner/plan', '/owner/poster', '/owner/reports', '/owner/settings',
]);
const sourceSchema = z.enum(['untagged', 'share', 'whatsapp', 'facebook', 'instagram', 'telegram', 'email', 'qr']);
const viewSchema = z.object({
  page: pageSchema,
  source: sourceSchema,
  browserId: z.string().regex(/^[a-f0-9]{32}$/),
});
const reportSchema = z.object({
  period: z.enum(['today', '7', '30', 'all']).default('7'),
  source: sourceSchema.optional(),
});
const indiaDate = "(now() AT TIME ZONE 'Asia/Kolkata')::date";
const viewLimit = createLimiter('page-view', 600, 1);

export const analyticsRoutes = Router();
analyticsRoutes.post('/view', async (req, res) => {
  if (req.get('sec-fetch-site') === 'cross-site') {
    res.status(403).end();
    return;
  }
  const view = viewSchema.parse(req.body);
  await viewLimit.use(clientIp(req));
  await sequelize.query(
    `INSERT INTO page_analytics (day, page, source, browser_id)
     VALUES (${indiaDate}, :page, :source, :browserId)
     ON CONFLICT (day, page, source, browser_id)
     DO UPDATE SET views = page_analytics.views + 1`,
    { replacements: view },
  );
  res.status(204).end();
});

interface ReportRow {
  page: string | null;
  source: string | null;
  views: number;
  visitors: number;
}

/** Mounted after the admin gate and session checks. Returns only aggregate counts. */
export const getAnalytics: RequestHandler = async (req, res) => {
  const { period, source } = reportSchema.parse(req.query);
  const days = period === 'all' ? null : period === 'today' ? 1 : Number(period);
  const rows = await sequelize.query<ReportRow>(
    `SELECT page, source, COALESCE(SUM(views), 0)::float8 AS views,
            COUNT(DISTINCT browser_id)::float8 AS visitors
     FROM page_analytics
     WHERE (CAST(:days AS integer) IS NULL OR day >= ${indiaDate} - (CAST(:days AS integer) - 1))
       AND (CAST(:source AS text) IS NULL OR source = :source)
     GROUP BY GROUPING SETS ((), (page), (source))
     ORDER BY views DESC, page, source`,
    { replacements: { days, source: source ?? null }, type: QueryTypes.SELECT },
  );
  const total = rows.find((row) => row.page === null && row.source === null)!;
  res.json({
    total: { views: total.views, visitors: total.visitors },
    pages: rows.flatMap(({ page, views, visitors }) => page === null ? [] : [{ name: page, views, visitors }]),
    sources: rows.flatMap(({ source, views, visitors }) => source === null ? [] : [{ name: source, views, visitors }]),
  });
};
