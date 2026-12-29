import { Router } from 'express';
import { requireCustomer } from '../../middleware/customer-session';
import { requireOwner } from '../../middleware/require-owner';
import * as adminOffers from './admin-offers.controller';
import {
  getAlerts,
  getAudience,
  getComeback,
  getPushStatus,
  getQuota,
  listHistory,
  listOffers,
  open,
  removeOffer,
  saveAlerts,
  saveComeback,
  sendOffer,
  subscribe,
  turnOff,
} from './notification.controller';

/** /api/push: notifications on this customer's device */
export const pushRoutes = Router();
pushRoutes.use(requireCustomer);
pushRoutes.get('/', getPushStatus);
pushRoutes.post('/', subscribe);
pushRoutes.post('/off', turnOff);

/** /api/notifications: opened by a customer */
export const customerNotificationRoutes = Router();
customerNotificationRoutes.get('/offers', requireCustomer, listOffers);
customerNotificationRoutes.delete('/offers/:notificationId', requireCustomer, removeOffer);
customerNotificationRoutes.post('/:notificationId/open', requireCustomer, open);

/** /api/shops/:shopId/notifications: for the owner */
export const shopNotificationRoutes = Router({ mergeParams: true });
shopNotificationRoutes.use(requireOwner);
shopNotificationRoutes.get('/', listHistory);
shopNotificationRoutes.get('/quota', getQuota);
shopNotificationRoutes.get('/audience', getAudience);
shopNotificationRoutes.get('/comeback', getComeback);
shopNotificationRoutes.put('/comeback', saveComeback);
shopNotificationRoutes.get('/reward-alerts', getAlerts);
shopNotificationRoutes.put('/reward-alerts', saveAlerts);
shopNotificationRoutes.post('/', sendOffer);

/** /api/admin/offers: offer limits, for the admin only (mounted after requireAdmin). */
export const adminOfferRoutes = Router();
adminOfferRoutes.get('/settings', adminOffers.getSettings);
adminOfferRoutes.put('/settings', adminOffers.saveSettings);
adminOfferRoutes.get('/shops/:shopId', adminOffers.getShopOffers);
adminOfferRoutes.put('/shops/:shopId', adminOffers.saveShopOffers);
