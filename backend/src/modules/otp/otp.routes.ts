import { Router } from 'express';
import { getMode, getSms, saveMode } from './otp.controller';

/** /api/admin/otp: only used inside the admin routes, after the login check */
export const adminOtpRoutes = Router();

adminOtpRoutes.get('/', getMode);
adminOtpRoutes.put('/', saveMode);
adminOtpRoutes.get('/sms', getSms);
