import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import {
  acceptStaffLink,
  createBillQr,
  createStaffLink,
  deleteBillQr,
  getBillQr,
  getCounterQr,
  getStaffLink,
  listDevices,
  readStaffLink,
  revokeDevice,
  startCounter,
} from './counter.controller';

/** For the owner: /api/shops/:shopId/counter-devices */
export const counterDeviceRoutes = Router({ mergeParams: true });

counterDeviceRoutes.use(requireOwner);
counterDeviceRoutes.get('/', listDevices);
counterDeviceRoutes.post('/', startCounter);
counterDeviceRoutes.post('/staff-links', createStaffLink);
counterDeviceRoutes.get('/staff-links/:linkId', getStaffLink);
counterDeviceRoutes.post('/:deviceId/revoke', revokeDevice);

/** For the counter device itself: /api/counter */
export const counterRoutes = Router();

counterRoutes.get('/qr', getCounterQr);
counterRoutes.post('/staff-link', readStaffLink);
counterRoutes.post('/staff-link/accept', acceptStaffLink);
counterRoutes.post('/bill-qr', createBillQr);
counterRoutes.get('/bill-qr/:id', getBillQr);
counterRoutes.delete('/bill-qr/:id', deleteBillQr);
