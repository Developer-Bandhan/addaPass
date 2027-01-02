import type { RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { getPlan, getSettings } from '../billing/subscription.service';
import { getVisiblePosters } from '../settings/poster-designs.service';
import { toBranchDtos } from '../branches/branch.dto';
import type { Shop } from './shop.model';
import * as shopService from './shop.service';
import { createShopSchema, shopIdSchema, updateShopSchema } from './shop.validation';

/** Lists fields one by one so that qrSecret can never be sent by accident. */
const toShopDto = async (shop: Shop) => ({
  id: shop.id,
  name: shop.name,
  logoUrl: shop.logoUrl,
  phone: shop.phone,
  mapsUrl: shop.mapsUrl,
  socialLinks: shop.socialLinks,
  rewardText: shop.rewardText,
  rewardImageUrl: shop.rewardImageUrl,
  visitsRequired: shop.visitsRequired,
  extraRewards: shop.extraRewards,
  rewardDays: shop.rewardDays,
  visitGapMinutes: shop.visitGapMinutes,
  redeemMode: shop.redeemMode,
  visitMode: shop.visitMode,
  visitRadius: shop.visitRadius,
  location:
    shop.latitude === null || shop.longitude === null
      ? null
      : { latitude: shop.latitude, longitude: shop.longitude },
  /** All branches with their own way to count visits. The first one is also in the fields above. */
  branches: await toBranchDtos(shop),
  minBill: shop.minBill,
  poster: shop.poster,
  /** The designs the owner can choose: the admin can hide some. */
  posterDesigns: await getVisiblePosters(),
  /** The admin turned the shop off: the owner app shows only that. */
  isTurnedOff: shop.turnedOffAt !== null,
  /** The admin's help number, shown on that page. Only for a shop that is off. */
  helpPhone: shop.turnedOffAt ? (await getSettings()).supportPhone : null,
  plan: await getPlan(shop),
});

export const listShops: RequestHandler = async (req, res) => {
  const shops = await shopService.listShops(currentOwner(req).id);
  res.json({ shops: await Promise.all(shops.map(toShopDto)) });
};

export const createShop: RequestHandler = async (req, res) => {
  const input = createShopSchema.parse(req.body);
  const shop = await shopService.createShop(currentOwner(req).id, input);
  res.status(201).json({ shop: await toShopDto(shop) });
};

export const getShop: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await shopService.getOwnedShop(currentOwner(req).id, shopId);
  res.json({ shop: await toShopDto(shop) });
};

export const updateShop: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = updateShopSchema.parse(req.body);
  const shop = await shopService.updateShop(currentOwner(req).id, shopId, input);
  res.json({ shop: await toShopDto(shop) });
};

export const replaceQrSecret: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  await shopService.replaceQrSecret(currentOwner(req).id, shopId);
  res.json({ ok: true });
};
