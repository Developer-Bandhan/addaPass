import type { RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { createSessionCookie } from '../../utils/session-cookie';
import { shopIdSchema } from '../shops/shop.validation';
import * as deviceService from './counter-device.service';
import { deviceParamsSchema, registerDeviceSchema } from './counter.validation';
import { createQrToken, QR_WINDOW_MS } from './qr-token.service';

const counterCookie = createSessionCookie('vc_counter', 365);

/** A device that missed this many QR refreshes is shown as not working. */
const ONLINE_MS = 3 * QR_WINDOW_MS;

export const startCounter: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const { name } = registerDeviceSchema.parse(req.body);
  const token = await deviceService.registerDevice(
    currentOwner(req).id,
    shopId,
    name,
    counterCookie.read(req),
  );
  counterCookie.set(res, token);
  res.status(201).json({ ok: true });
};

export const listDevices: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const devices = await deviceService.listDevices(currentOwner(req).id, shopId);
  res.json({
    devices: devices.map((device) => ({
      id: device.id,
      name: device.name,
      lastSeenAt: device.lastSeenAt,
      isOnline: device.lastSeenAt !== null && Date.now() - device.lastSeenAt.getTime() < ONLINE_MS,
    })),
  });
};

export const revokeDevice: RequestHandler = async (req, res) => {
  const { shopId, deviceId } = deviceParamsSchema.parse(req.params);
  await deviceService.revokeDevice(currentOwner(req).id, shopId, deviceId);
  res.json({ ok: true });
};

/** What the counter screen shows. Called by the counter device every 30 seconds. */
export const getCounterQr: RequestHandler = async (req, res) => {
  const cookie = counterCookie.read(req);
  const shop = await deviceService.getCounterShop(cookie);
  counterCookie.set(res, cookie!); // a device in daily use never gets logged out

  const { token, refreshInMs } = createQrToken(shop);
  res.set('Cache-Control', 'no-store').json({
    // A shop that accepts visits itself has one QR that never changes.
    path: shop.visitMode === 'approve' ? `/s/${shop.id}` : `/v/${shop.id}?t=${token}`,
    refreshInMs,
    shop: {
      name: shop.name,
      logoUrl: shop.logoUrl,
      rewardText: shop.rewardText,
      visitsRequired: shop.visitsRequired,
    },
  });
};
