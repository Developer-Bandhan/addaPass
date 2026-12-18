import type { Request, RequestHandler } from 'express';
import { currentCustomer } from '../../middleware/customer-session';
import { currentOwner } from '../../middleware/require-owner';
import * as service from './feedback.service';
import {
  feedbackIdSchema,
  feedbackSettingsSchema,
  listFeedbackSchema,
  markDoneSchema,
  sendFeedbackSchema,
} from './feedback.validation';

const device = (req: Request) => req.get('user-agent') ?? null;

// --- owners and customers ---

/** Whether to show the feedback button. Open to everyone. */
export const getStatus: RequestHandler = async (_req, res) => {
  res.json({ isOn: await service.isFeedbackOn() });
};

export const sendFromOwner: RequestHandler = async (req, res) => {
  const input = sendFeedbackSchema.parse(req.body);
  await service.sendFeedback({ role: 'owner', id: currentOwner(req).id, device: device(req) }, input);
  res.status(201).json({ ok: true });
};

export const sendFromCustomer: RequestHandler = async (req, res) => {
  const input = sendFeedbackSchema.parse(req.body);
  await service.sendFeedback(
    { role: 'customer', id: currentCustomer(req).id, device: device(req) },
    input,
  );
  res.status(201).json({ ok: true });
};

// --- admin ---

export const list: RequestHandler = async (req, res) => {
  const { show } = listFeedbackSchema.parse(req.query);
  res.json(await service.listFeedback(show));
};

export const markDone: RequestHandler = async (req, res) => {
  const { feedbackId } = feedbackIdSchema.parse(req.params);
  await service.markDone(feedbackId, markDoneSchema.parse(req.body).done);
  res.json({ ok: true });
};

export const saveSettings: RequestHandler = async (req, res) => {
  await service.setFeedbackOn(feedbackSettingsSchema.parse(req.body).isOn);
  res.json({ ok: true });
};
