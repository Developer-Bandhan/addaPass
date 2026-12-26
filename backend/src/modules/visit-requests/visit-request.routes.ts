import { Router } from 'express';
import { requireCustomer } from '../../middleware/customer-session';
import { requireOwner } from '../../middleware/require-owner';
import { accept, getLatest, listForShop, reject, requestVisit } from './visit-request.controller';

/** For the customer: /api/visit-requests */
export const visitRequestRoutes = Router();

visitRequestRoutes.use(requireCustomer);
visitRequestRoutes.post('/', requestVisit);
visitRequestRoutes.get('/:shopId', getLatest);

/** For the owner: /api/shops/:shopId/visit-requests */
export const shopVisitRequestRoutes = Router({ mergeParams: true });

shopVisitRequestRoutes.use(requireOwner);
shopVisitRequestRoutes.get('/', listForShop);
shopVisitRequestRoutes.post('/:requestId/accept', accept);
shopVisitRequestRoutes.post('/:requestId/reject', reject);
