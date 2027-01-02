import { Router } from 'express';
import { accept, giveItem, listRequests, reject } from './staff-phone.controller';

/**
 * /api/staff-phone: what the phone of a branch may do without the owner's login. Every route checks
 * the phone's own cookie, and reaches only the visits and free items of its branch.
 */
export const staffPhoneRoutes = Router();

staffPhoneRoutes.get('/requests', listRequests);
staffPhoneRoutes.post('/visit-requests/:id/accept', accept);
staffPhoneRoutes.post('/visit-requests/:id/reject', reject);
staffPhoneRoutes.post('/redemptions/:id/give', giveItem);
