import type { RequestHandler } from 'express';
import { env } from '../../config/env';
import { currentCustomer, currentDeviceId } from '../../middleware/customer-session';
import { currentOwner } from '../../middleware/require-owner';
import { getOwnedShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { toCardDto } from '../visits/visit.dto';
import { countAudience } from './audience.service';
import * as comebackService from './comeback.service';
import { getRewardAlerts, saveRewardAlerts } from './reward-alerts.service';
import { getHistory } from './history.service';
import {
  audienceSchema,
  comebackSchema,
  notificationIdSchema,
  rewardAlertsSchema,
  offerSchema,
  subscribeSchema,
} from './notification.validation';
import * as offerService from './offer.service';
import { listInbox, removeFromInbox } from './inbox.service';
import { openNotification } from './open.service';
import * as subscriptionService from './subscription.service';

// --- customer ---

export const getPushStatus: RequestHandler = async (req, res) => {
  res.json({
    publicKey: env.vapid.publicKey,
    isOn: await subscriptionService.isOn(currentDeviceId(req)),
  });
};

export const subscribe: RequestHandler = async (req, res) => {
  const { endpoint, keys } = subscribeSchema.parse(req.body);
  await subscriptionService.subscribe(currentDeviceId(req), { endpoint, ...keys });
  res.json({ ok: true });
};

export const turnOff: RequestHandler = async (req, res) => {
  await subscriptionService.turnOff(currentDeviceId(req));
  res.json({ ok: true });
};

/** Offers of the last 30 days, also those whose phone notification was swiped away. */
export const listOffers: RequestHandler = async (req, res) => {
  res.json({ offers: await listInbox(currentCustomer(req).id) });
};

export const removeOffer: RequestHandler = async (req, res) => {
  const { notificationId } = notificationIdSchema.parse(req.params);
  await removeFromInbox(currentCustomer(req).id, notificationId);
  res.json({ ok: true });
};

export const open: RequestHandler = async (req, res) => {
  const { notificationId } = notificationIdSchema.parse(req.params);
  const { notification, shop, membership } = await openNotification(
    currentCustomer(req).id,
    notificationId,
  );
  res.json({
    offer: {
      title: notification.title,
      body: notification.body,
      imageUrl: notification.imageUrl,
      createdAt: notification.createdAt,
    },
    card: await toCardDto(membership, shop),
  });
};

// --- owner ---

export const getQuota: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json({ quota: await offerService.getQuota(shop) });
};

export const getAudience: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = audienceSchema.parse(req.query);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json(await countAudience(offerService.toAudience(shop.id, input)));
};

export const sendOffer: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = offerSchema.parse(req.body);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.status(202).json({ quota: await offerService.createOffer(shop, input) });
};

/** The "We miss you" setting, and how many customers are away that long now. */
export const getComeback: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  const settings = comebackService.getComeback(shop);
  const away = await Promise.all(
    comebackService.COMEBACK_DAY_CHOICES.map((days) => comebackService.countDue(shop, days)),
  );
  res.json({
    comeback: settings,
    away: Object.fromEntries(comebackService.COMEBACK_DAY_CHOICES.map((d, i) => [d, away[i]])),
  });
};

export const saveComeback: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = comebackSchema.parse(req.body);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json({ comeback: await comebackService.saveComeback(shop, input) });
};

export const getAlerts: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json({ alerts: getRewardAlerts(shop) });
};

export const saveAlerts: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = rewardAlertsSchema.parse(req.body);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json({ alerts: await saveRewardAlerts(shop, input) });
};

export const listHistory: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  res.json(await getHistory(shop.id));
};
