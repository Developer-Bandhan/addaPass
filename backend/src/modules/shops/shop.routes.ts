import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import { createShop, getShop, listShops, replaceQrSecret, updateShop } from './shop.controller';

/** The owner's own shops. Every route needs an owner session. */
export const shopRoutes = Router();

shopRoutes.use(requireOwner);
shopRoutes.get('/', listShops);
shopRoutes.post('/', createShop);
shopRoutes.get('/:shopId', getShop);
shopRoutes.patch('/:shopId', updateShop);
shopRoutes.post('/:shopId/new-qr-secret', replaceQrSecret);
