import { Router } from 'express';
import { getAll, save } from './settings.controller';

/** /api/admin/settings: only used inside the admin routes, after the login check */
export const adminSettingsRoutes = Router();

adminSettingsRoutes.get('/', getAll);
adminSettingsRoutes.put('/', save);
