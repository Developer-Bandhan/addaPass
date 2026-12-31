import { Router } from 'express';
import { getAll, getPosters, save, savePoster } from './settings.controller';

/** /api/admin/settings: only used inside the admin routes, after the login check */
export const adminSettingsRoutes = Router();

adminSettingsRoutes.get('/', getAll);
adminSettingsRoutes.put('/', save);
adminSettingsRoutes.get('/posters', getPosters);
adminSettingsRoutes.put('/posters/:design', savePoster);
