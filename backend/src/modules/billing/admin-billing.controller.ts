import type { RequestHandler } from 'express';
import { getAnyShop as getShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import * as billing from './admin-billing.service';
import {
  discountSchema,
  extraCountersSchema,
  idSchema,
  manualPaymentSchema,
  paymentQuerySchema,
  planEndSchema,
  planSchema,
  settingsSchema,
} from './billing.validation';
import * as paymentService from './payment.service';
import { getPlan } from './subscription.service';

const idOf = (params: unknown) => idSchema.parse(params).id;

export const getSetup: RequestHandler = async (_req, res) => {
  res.json(await billing.getSetup());
};

export const saveSettings: RequestHandler = async (req, res) => {
  await billing.saveSettings(settingsSchema.parse(req.body));
  res.json({ ok: true });
};

export const addPlan: RequestHandler = async (req, res) => {
  await billing.addPlan(planSchema.parse(req.body));
  res.status(201).json({ ok: true });
};

export const savePlan: RequestHandler = async (req, res) => {
  await billing.savePlan(idOf(req.params), planSchema.parse(req.body));
  res.json({ ok: true });
};

export const deletePlan: RequestHandler = async (req, res) => {
  await billing.deletePlan(idOf(req.params));
  res.json({ ok: true });
};

export const addDiscount: RequestHandler = async (req, res) => {
  await billing.addDiscount(discountSchema.parse(req.body));
  res.status(201).json({ ok: true });
};

export const saveDiscount: RequestHandler = async (req, res) => {
  await billing.saveDiscount(idOf(req.params), discountSchema.parse(req.body));
  res.json({ ok: true });
};

export const deleteDiscount: RequestHandler = async (req, res) => {
  await billing.deleteDiscount(idOf(req.params));
  res.json({ ok: true });
};

export const getSummary: RequestHandler = async (_req, res) => {
  res.json(await billing.getSummary());
};

export const listPayments: RequestHandler = async (req, res) => {
  res.json(await billing.listPayments(paymentQuerySchema.parse(req.query)));
};

export const addPayment: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = manualPaymentSchema.parse(req.body);
  await getShop(shopId);
  await paymentService.addManualPayment(shopId, input);
  res.status(201).json({ plan: await getPlan(await getShop(shopId)) });
};

/** Counter phones for one shop on top of its plan. */
export const setExtraCounters: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const { extraCounters } = extraCountersSchema.parse(req.body);
  await paymentService.setExtraCounters(shopId, extraCounters);
  await billing.logAction(shopId, `Set extra counter phones to ${extraCounters}`);
  res.json({ ok: true });
};

export const cancelPayment: RequestHandler = async (req, res) => {
  const { payment, isDateRestored } = await paymentService.cancelPayment(idOf(req.params));
  await billing.logAction(payment.shopId, `Undid the payment of ₹${payment.amount}`);
  res.json({ isDateRestored });
};

export const setPlanEnd: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const { endsOn, reason } = planEndSchema.parse(req.body);
  await paymentService.setPlanEnd(shopId, endsOn);
  await billing.logAction(shopId, `Set the end of the plan to ${endsOn}: ${reason}`);
  res.json({ plan: await getPlan(await getShop(shopId)) });
};
