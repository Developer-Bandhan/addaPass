import { Router } from 'express';
import { requireCustomer } from '../../middleware/customer-session';
import { requireOwner } from '../../middleware/require-owner';
import {
  getRedemption,
  getShopRedemption,
  giveByScan,
  giveByTap,
  listActive,
  redeem,
} from './redemption.controller';

/** For the customer: /api/redemptions */
export const redemptionRoutes = Router();

redemptionRoutes.use(requireCustomer);
redemptionRoutes.post('/', redeem);
redemptionRoutes.get('/active', listActive);
redemptionRoutes.get('/:redemptionId', getRedemption);
redemptionRoutes.post('/:redemptionId/give', giveByTap);

/** For the owner who scanned a ticket: /api/shops/:shopId/redemptions */
export const shopRedemptionRoutes = Router({ mergeParams: true });

shopRedemptionRoutes.use(requireOwner);
shopRedemptionRoutes.get('/:redemptionId', getShopRedemption);
shopRedemptionRoutes.post('/:redemptionId/give', giveByScan);
