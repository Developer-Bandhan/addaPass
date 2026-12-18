import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import {
  adjustCustomer,
  exportCsv,
  exportVCard,
  getToday,
  listCustomers,
} from './dashboard.controller';

/** /api/shops/:shopId/dashboard */
export const dashboardRoutes = Router({ mergeParams: true });

dashboardRoutes.use(requireOwner);
dashboardRoutes.get('/today', getToday);
dashboardRoutes.get('/customers', listCustomers);
dashboardRoutes.get('/customers.csv', exportCsv);
dashboardRoutes.get('/customers.vcf', exportVCard);
dashboardRoutes.post('/customers/:customerId/adjust', adjustCustomer);
