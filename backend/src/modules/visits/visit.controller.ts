import type { RequestHandler } from 'express';
import { currentCustomer, currentCustomerOrNull } from '../../middleware/customer-session';
import { clientIp } from '../../utils/client-ip';
import { createLimiter } from '../../utils/rate-limit';
import { createToken } from '../../utils/tokens';
import { requireOpenCard } from '../billing/subscription.service';
import { toPublicShopDto } from '../shops/shop.dto';
import { getShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { listWaitingShops } from '../visit-requests/visit-request.service';
import * as membershipService from './membership.service';
import { joinSource, pendingCookie } from './pending-cookie';
import { toCardDto, toVisitDto } from './visit.dto';
import * as visitService from './visit.service';
import { joinTargetSchema, scanSchema, shopNotificationsSchema } from './visit.validation';

// Loose on purpose: all customers on one mobile network or shop Wi-Fi can share an IP.
const scansPerIp = createLimiter('scan-ip', 300, 5);

export const scan: RequestHandler = async (req, res) => {
  await scansPerIp.use(clientIp(req));
  const { shopId, token, phoneKey } = scanSchema.parse(req.body);
  const customer = currentCustomerOrNull(req);
  const result = await visitService.scan({
    shopId,
    qr: { token, phoneKey: phoneKey ?? customer?.id ?? createToken() },
    customerId: customer?.id ?? null,
    pendingToken: pendingCookie.read(req),
  });

  if (result.status === 'join_needed') {
    pendingCookie.set(res, result.pendingToken);
    res.json({
      status: result.status,
      shop: await toPublicShopDto(result.shop),
      customerName: customer?.name ?? null,
    });
    return;
  }
  res.json(await toVisitDto(result));
};

export const listCards: RequestHandler = async (req, res) => {
  const customer = currentCustomer(req);
  const [cards, waitingShopIds] = await Promise.all([
    membershipService.listCards(customer.id),
    listWaitingShops(customer.id),
  ]);
  res.json({
    customer: { name: customer.name, phone: customer.phone },
    cards: await Promise.all(cards.map((card) => toCardDto(card, card.shop))),
    /** Shops that have not accepted this customer's last visit yet. */
    waitingShopIds,
  });
};

/** For the wall poster: the shop, and the visitor's card if they have one. */
export const getShopCard: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getShop(shopId);
  const customer = currentCustomerOrNull(req);
  const membership = customer && (await membershipService.findMembership(shopId, customer.id));
  // Says it before the visitor fills in the form.
  if (!membership) await requireOpenCard(shop);
  res.json({
    shop: await toPublicShopDto(shop),
    customerName: customer?.name ?? null,
    card: membership && await toCardDto(membership, shop),
  });
};

/** Turns one shop's notifications on or off for this customer. */
export const setShopNotifications: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const { on } = shopNotificationsSchema.parse(req.body);
  await membershipService.setShopNotifications(shopId, currentCustomer(req).id, on);
  res.json({ on });
};

export const joinShop: RequestHandler = async (req, res) => {
  const { shopId, source } = joinTargetSchema.parse(req.body);
  const result = await membershipService.joinAsCustomer(
    shopId,
    currentCustomer(req).id,
    joinSource(req, source),
  );
  if (source === 'scan') pendingCookie.clear(res);
  res.json(await toVisitDto(result));
};
