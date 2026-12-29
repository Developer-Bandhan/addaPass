import type { Request, RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import type { Shop } from '../shops/shop.model';
import { getOwnedShop, getShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import type { Payment } from './billing.model';
import { buySchema, completeSchema, paymentParamsSchema } from './billing.validation';
import { paymentProvider } from './payment.provider';
import * as paymentService from './payment.service';
import { listPrices } from './pricing.service';
import { countCounters, countOpenBranches, limitsOf } from '../branches/branch.service';
import { getPlan, getSettings } from './subscription.service';

/** The shop in the URL, but only if it belongs to the logged-in owner. */
const ownedShop = (req: Request) =>
  getOwnedShop(currentOwner(req).id, shopIdSchema.parse(req.params).shopId);

const toPaymentDto = (payment: Payment) => ({
  id: payment.id,
  months: payment.months,
  branches: payment.branches,
  counters: payment.counters,
  amount: payment.amount,
  method: payment.method,
  status: payment.status,
  paidAt: payment.paidAt,
  endsAfter: payment.endsAfter,
});

/** The prices on the website. Needs no login. */
export const getPublicPrices: RequestHandler = async (_req, res) => {
  const [{ trialDays }, plans] = await Promise.all([getSettings(), listPrices(null)]);
  res.json({ trialDays, plans });
};

const planDetails = async (shop: Shop) => {
  const [plan, settings, plans, payments, branches, counters] = await Promise.all([
    getPlan(shop),
    getSettings(),
    listPrices(shop.id),
    paymentService.listPaid(shop.id),
    countOpenBranches(shop),
    countCounters(shop.id),
  ]);
  return {
    plan,
    limits: limitsOf(shop),
    /** Open branches and counter phones in use, to warn before a smaller plan. */
    used: { branches, counters },
    extraCounters: shop.extraCounters,
    plans: await Promise.all(
      plans.map(async (price) => ({
        ...price,
        endsAfter: await paymentService.endAfterBuying(shop, price),
      })),
    ),
    payments: payments.map(toPaymentDto),
    canPayOnline: paymentProvider !== null,
    supportPhone: settings.supportPhone,
  };
};

export const getShopPlan: RequestHandler = async (req, res) => {
  res.json(await planDetails(await ownedShop(req)));
};

export const quote: RequestHandler = async (req, res) => {
  const { planId, code } = buySchema.parse(req.body);
  res.json({ price: await paymentService.quote(await ownedShop(req), planId, code) });
};

export const startPayment: RequestHandler = async (req, res) => {
  const { planId, code } = buySchema.parse(req.body);
  const shop = await ownedShop(req);
  const { payment, window, checkout } = await paymentService.startPayment(shop, planId, code);
  res.status(201).json({
    payment: toPaymentDto(payment),
    window,
    checkout,
    plan: await getPlan(await getShop(shop.id)),
  });
};

export const completePayment: RequestHandler = async (req, res) => {
  const { paymentId } = paymentParamsSchema.parse(req.params);
  const { proof } = completeSchema.parse(req.body);
  const shop = await ownedShop(req);
  const payment = await paymentService.completePayment(shop.id, paymentId, proof);
  res.json({ payment: toPaymentDto(payment), plan: await getPlan(await getShop(shop.id)) });
};
