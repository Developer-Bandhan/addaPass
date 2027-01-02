import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { setupAssociations } from './database/associations';
import { errorHandler, notFound } from './middleware/error-handler';
import { adminRoutes } from './modules/admin/admin.routes';
import { analyticsRoutes } from './modules/analytics/analytics.routes';
import { gatewayRoutes, priceRoutes, shopPlanRoutes } from './modules/billing/billing.routes';
import { branchRoutes } from './modules/branches/branch.routes';
import { counterDeviceRoutes, counterRoutes } from './modules/counter/counter.routes';
import { customerRoutes } from './modules/customers/customer.routes';
import { dashboardRoutes } from './modules/dashboard/dashboard.routes';
import { feedbackRoutes } from './modules/feedback/feedback.routes';
import { healthRoutes } from './modules/health/health.routes';
import {
  customerNotificationRoutes,
  pushRoutes,
  shopNotificationRoutes,
} from './modules/notifications/notification.routes';
import { ownerRoutes } from './modules/owners/owner.routes';
import { redemptionRoutes, shopRedemptionRoutes } from './modules/redemptions/redemption.routes';
import { shopRoutes } from './modules/shops/shop.routes';
import { staffPhoneRoutes } from './modules/staff-phone/staff-phone.routes';
import { uploadRoutes } from './modules/uploads/upload.routes';
import { shopVisitRequestRoutes, visitRequestRoutes } from './modules/visit-requests/visit-request.routes';
import { cardRoutes, visitRoutes } from './modules/visits/visit.routes';

export function createApp(): Express {
  setupAssociations();

  const app = express();
  app.set('trust proxy', env.trustProxyHops);
  app.use(helmet());
  // No API answer may be kept by a browser or a CDN: it could show one person's data to another.
  // Pictures (GET or HEAD /api/uploads/...) are left out: they never change and keep their long cache,
  // which express.static sets only when no Cache-Control is there yet.
  app.use('/api', (req, res, next) => {
    const isPicture = (req.method === 'GET' || req.method === 'HEAD') && req.path.startsWith('/uploads/');
    if (!isPicture) res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(cookieParser());
  // Before express.json(): needs the body exactly as it came, to check the signature.
  app.use('/api/payments', gatewayRoutes);
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/health', healthRoutes);
  app.use('/api/owners', ownerRoutes);
  app.use('/api/shops/:shopId/branches', branchRoutes);
  app.use('/api/shops/:shopId/counter-devices', counterDeviceRoutes);
  app.use('/api/shops/:shopId/notifications', shopNotificationRoutes);
  app.use('/api/shops/:shopId/dashboard', dashboardRoutes);
  app.use('/api/shops/:shopId/redemptions', shopRedemptionRoutes);
  app.use('/api/shops/:shopId/visit-requests', shopVisitRequestRoutes);
  app.use('/api/shops/:shopId/plan', shopPlanRoutes);
  app.use('/api/shops', shopRoutes);
  app.use('/api/prices', priceRoutes);
  app.use('/api/counter', counterRoutes);
  app.use('/api/staff-phone', staffPhoneRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/visits', visitRoutes);
  app.use('/api/visit-requests', visitRequestRoutes);
  app.use('/api/cards', cardRoutes);
  app.use('/api/redemptions', redemptionRoutes);
  app.use('/api/push', pushRoutes);
  app.use('/api/notifications', customerNotificationRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api/feedback', feedbackRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
