import { Router } from 'express';
import { loadCustomer, requireCustomer } from '../../middleware/customer-session';
import { getShopCard, joinShop, listCards, scan, setShopNotifications } from './visit.controller';

/** /api/visits */
export const visitRoutes = Router();
visitRoutes.post('/scan', loadCustomer, scan);

/** /api/cards */
export const cardRoutes = Router();
cardRoutes.get('/', requireCustomer, listCards);
cardRoutes.post('/', requireCustomer, joinShop);
cardRoutes.get('/:shopId', loadCustomer, getShopCard);
cardRoutes.put('/:shopId/notifications', requireCustomer, setShopNotifications);
