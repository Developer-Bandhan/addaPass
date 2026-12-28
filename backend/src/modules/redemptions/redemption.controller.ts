import type { Request, RequestHandler } from 'express';
import { currentCustomer } from '../../middleware/customer-session';
import { currentOwner } from '../../middleware/require-owner';
import { getOwnedShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { scanSchema } from '../visits/visit.validation';
import * as redemptionService from './redemption.service';
import type { RedemptionDetails } from './redemption.service';
import { redemptionIdSchema } from './redemption.validation';

const toDto = (redemption: RedemptionDetails) => ({
  id: redemption.id,
  shopId: redemption.shopId,
  shopName: redemption.shop.name,
  rewardText: redemption.rewardText ?? redemption.shop.rewardText,
  customerName: redemption.customer.name,
  status: redemption.status,
  givenAt: redemption.givenAt,
  redeemMode: redemption.shop.redeemMode,
  createdAt: redemption.createdAt,
  // Lets the phone show the right time even if its own clock is wrong.
  serverTime: new Date(),
});

const redemptionId = (req: Request) => redemptionIdSchema.parse(req.params).redemptionId;

export const redeem: RequestHandler = async (req, res) => {
  const customer = currentCustomer(req);
  const { shopId, token, phoneKey } = scanSchema.parse(req.body);
  const redemption = await redemptionService.redeem(customer, shopId, {
    token,
    phoneKey: phoneKey ?? customer.id,
  });
  res.json({ redemption: toDto(redemption) });
};

export const listActive: RequestHandler = async (req, res) => {
  const redemptions = await redemptionService.listActive(currentCustomer(req).id);
  res.json({ redemptions: redemptions.map(toDto) });
};

export const getRedemption: RequestHandler = async (req, res) => {
  const customerId = currentCustomer(req).id;
  const redemption = await redemptionService.getRedemption({ id: redemptionId(req), customerId });
  res.json({ redemption: toDto(redemption) });
};

/** The shop taps on the customer's phone. */
export const giveByTap: RequestHandler = async (req, res) => {
  const customerId = currentCustomer(req).id;
  const redemption = await redemptionService.giveByTap({ id: redemptionId(req), customerId });
  res.json({ redemption: toDto(redemption) });
};

/** A ticket is found only by the shop that it belongs to. */
const shopTicket = async (req: Request) => {
  const shop = await getOwnedShop(currentOwner(req).id, shopIdSchema.parse(req.params).shopId);
  return { id: redemptionId(req), shopId: shop.id };
};

export const getShopRedemption: RequestHandler = async (req, res) => {
  const redemption = await redemptionService.getRedemption(await shopTicket(req));
  res.json({ redemption: toDto(redemption) });
};

export const giveByScan: RequestHandler = async (req, res) => {
  const redemption = await redemptionService.give(await shopTicket(req), 'scan');
  res.json({ redemption: toDto(redemption) });
};
