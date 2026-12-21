import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import {
  adjustCustomer,
  // exportCsv, // off for now, see below
  exportVCard,
  getStats,
  getToday,
  listCustomers,
} from './dashboard.controller';

/** /api/shops/:shopId/dashboard */
export const dashboardRoutes = Router({ mergeParams: true });

dashboardRoutes.use(requireOwner);
dashboardRoutes.get('/today', getToday);
dashboardRoutes.get('/stats', getStats);
dashboardRoutes.get('/customers', listCustomers);
// CSV download is off for now (user decision, 2026-12-21). Remove the comments here and at the
// import above, and show the button in frontend customer-list.tsx, to turn it on again.
// dashboardRoutes.get('/customers.csv', exportCsv);
dashboardRoutes.get('/customers.vcf', exportVCard);
dashboardRoutes.post('/customers/:customerId/adjust', adjustCustomer);
