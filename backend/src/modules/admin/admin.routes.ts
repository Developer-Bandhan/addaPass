import { Router } from 'express';
import { getAnalytics } from '../analytics/analytics.routes';
import { adminBillingRoutes } from '../billing/billing.routes';
import { adminFeedbackRoutes } from '../feedback/feedback.routes';
import { adminFinanceRoutes } from '../finance/finance.routes';
import { adminOfferRoutes } from '../notifications/notification.routes';
import { adminOtpRoutes } from '../otp/otp.routes';
import { adminSettingsRoutes } from '../settings/settings.routes';
import {
  checkGate,
  deleteShop,
  getActivity,
  getCustomer,
  getMe,
  getBadges,
  getOverview,
  getServer,
  getShop,
  listCustomers,
  listShopCustomers,
  listShops,
  login,
  logout,
  logoutOtherDevices,
  logoutShopOwner,
  turnOffShop,
  turnOnShop,
  neverCache,
  openGate,
  requireAdmin,
  requireGate,
} from './admin.controller';

/** /api/admin: only /billing, /profit, /offers, /feedback, /otp, /settings, the logouts and turning off or deleting a shop change something. The rest only reads data. */
export const adminRoutes = Router();

adminRoutes.use(neverCache);
adminRoutes.get('/gate/:key', openGate);

adminRoutes.use(requireGate);
adminRoutes.get('/gate', checkGate);
adminRoutes.post('/login', login);
adminRoutes.post('/logout', logout);

adminRoutes.use(requireAdmin);
adminRoutes.get('/me', getMe);
adminRoutes.post('/logout-others', logoutOtherDevices);
adminRoutes.get('/overview', getOverview);
adminRoutes.get('/badges', getBadges);
adminRoutes.get('/shops', listShops);
adminRoutes.get('/shops/:shopId', getShop);
adminRoutes.delete('/shops/:shopId', deleteShop);
adminRoutes.get('/shops/:shopId/customers', listShopCustomers);
adminRoutes.post('/shops/:shopId/logout-owner', logoutShopOwner);
adminRoutes.post('/shops/:shopId/turn-off', turnOffShop);
adminRoutes.post('/shops/:shopId/turn-on', turnOnShop);
adminRoutes.get('/customers', listCustomers);
adminRoutes.get('/customers/:customerId', getCustomer);
adminRoutes.get('/activity', getActivity);
adminRoutes.get('/analytics', getAnalytics);
adminRoutes.use('/billing', adminBillingRoutes);
adminRoutes.use('/profit', adminFinanceRoutes);
adminRoutes.use('/offers', adminOfferRoutes);
adminRoutes.use('/feedback', adminFeedbackRoutes);
adminRoutes.use('/otp', adminOtpRoutes);
adminRoutes.use('/settings', adminSettingsRoutes);
adminRoutes.get('/server', getServer);
