import { Router } from 'express';
import { requireCustomer } from '../../middleware/customer-session';
import { requireOwner } from '../../middleware/require-owner';
import * as feedback from './feedback.controller';

/** /api/feedback: sent by owners and customers */
export const feedbackRoutes = Router();
feedbackRoutes.get('/', feedback.getStatus);
feedbackRoutes.post('/owner', requireOwner, feedback.sendFromOwner);
feedbackRoutes.post('/customer', requireCustomer, feedback.sendFromCustomer);

/** /api/admin/feedback: for the admin only (mounted after requireAdmin). */
export const adminFeedbackRoutes = Router();
adminFeedbackRoutes.get('/', feedback.list);
adminFeedbackRoutes.patch('/:feedbackId', feedback.markDone);
adminFeedbackRoutes.put('/settings', feedback.saveSettings);
