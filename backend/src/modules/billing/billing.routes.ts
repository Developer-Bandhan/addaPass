import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import * as admin from './admin-billing.controller';
import {
  completePayment,
  getPublicPrices,
  getShopPlan,
  quote,
  startPayment,
} from './billing.controller';

/** /api/prices: for the website, without a login */
export const priceRoutes = Router();

priceRoutes.get('/', getPublicPrices);

/** /api/shops/:shopId/plan: the owner's plan and payments */
export const shopPlanRoutes = Router({ mergeParams: true });

shopPlanRoutes.use(requireOwner);
shopPlanRoutes.get('/', getShopPlan);
shopPlanRoutes.post('/quote', quote);
shopPlanRoutes.post('/payments', startPayment);
shopPlanRoutes.post('/payments/:paymentId/complete', completePayment);

/** /api/admin/billing: only used inside the admin routes, after the login check */
export const adminBillingRoutes = Router();

adminBillingRoutes.get('/setup', admin.getSetup);
adminBillingRoutes.put('/settings', admin.saveSettings);
adminBillingRoutes.post('/plans', admin.addPlan);
adminBillingRoutes.put('/plans/:id', admin.savePlan);
adminBillingRoutes.delete('/plans/:id', admin.deletePlan);
adminBillingRoutes.post('/discounts', admin.addDiscount);
adminBillingRoutes.put('/discounts/:id', admin.saveDiscount);
adminBillingRoutes.delete('/discounts/:id', admin.deleteDiscount);
adminBillingRoutes.get('/summary', admin.getSummary);
adminBillingRoutes.get('/payments', admin.listPayments);
adminBillingRoutes.post('/payments/:id/cancel', admin.cancelPayment);
adminBillingRoutes.post('/shops/:shopId/payments', admin.addPayment);
adminBillingRoutes.put('/shops/:shopId/end', admin.setPlanEnd);
