import type { RequestHandler } from 'express';
import { z } from 'zod';
import { shopIdSchema } from '../shops/shop.validation';
import * as service from './admin-offers.service';
import { getOfferSettings } from './offer.service';

const perMonth = z.coerce.number('Enter a number.').int('Enter a whole number.').min(0).max(100, 'At most 100.');
const perDay = z.coerce.number('Enter a number.').int('Enter a whole number.').min(0).max(10, 'At most 10.');

const limitsSchema = z.object({ perMonth, perDay, unlimited: z.boolean() });
const shopOffersSchema = z.object({
  perMonth: perMonth.nullable(),
  perDay: perDay.nullable(),
  extra: z.coerce.number('Enter a number.').int('Enter a whole number.').min(0).max(100, 'At most 100.'),
  stopped: z.boolean(),
  unlimited: z.boolean(),
});

export const getSettings: RequestHandler = async (_req, res) => {
  res.json({ settings: await getOfferSettings() });
};

export const saveSettings: RequestHandler = async (req, res) => {
  await service.saveOfferSettings(limitsSchema.parse(req.body));
  res.json({ ok: true });
};

export const getShopOffers: RequestHandler = async (req, res) => {
  res.json(await service.getShopOffers(shopIdSchema.parse(req.params).shopId));
};

export const saveShopOffers: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  await service.saveShopOffers(shopId, shopOffersSchema.parse(req.body));
  res.json({ ok: true });
};
