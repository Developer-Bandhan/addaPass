import type { RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { activeMinBill, type Shop } from '../shops/shop.model';
import { getOwnedShop } from '../shops/shop.service';
import { branchNames, limitsOf } from '../branches/branch.service';
import { createSessionCookie } from '../../utils/session-cookie';
import { shopIdSchema } from '../shops/shop.validation';
import * as deviceService from './counter-device.service';
import { BILL_QR_SHOW_MS, closeBillQr, isBillQrScanned, openBillQr } from './bill-qr.service';
import { billQrIdSchema, deviceParamsSchema, registerDeviceSchema } from './counter.validation';
import { createQrToken, QR_WINDOW_MS } from './qr-token.service';

const counterCookie = createSessionCookie('vc_counter', 365);

/** A device that missed this many QR refreshes is shown as not working. */
const ONLINE_MS = 3 * QR_WINDOW_MS;

export const startCounter: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const input = registerDeviceSchema.parse(req.body);
  const token = await deviceService.registerDevice(
    currentOwner(req).id,
    shopId,
    input,
    counterCookie.read(req),
  );
  counterCookie.set(res, token);
  res.status(201).json({ ok: true });
};

export const listDevices: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await getOwnedShop(currentOwner(req).id, shopId);
  const devices = await deviceService.listDevices(shop.ownerId, shop.id);
  const names = await branchNames(shop, devices.map((device) => device.branchId));
  res.json({
    limit: limitsOf(shop).counters,
    devices: devices.map((device) => ({
      id: device.id,
      name: device.name,
      branchName: names.get(device.branchId),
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

const qrPath = (shopId: string, token: string) => `/v/${shopId}?t=${token}`;

function counterPath(shop: Shop, token: string): string | null {
  // A shop that accepts visits itself has one QR that never changes.
  if (shop.visitMode === 'approve') return `/s/${shop.id}`;
  // With a smallest bill there is no QR until the cashier opens one.
  return shop.minBill === null ? qrPath(shop.id, token) : null;
}

/** What the counter screen shows. Called by the counter device every 30 seconds. */
export const getCounterQr: RequestHandler = async (req, res) => {
  const cookie = counterCookie.read(req);
  const { shop, branchId } = await deviceService.getCounter(cookie);
  counterCookie.set(res, cookie!); // a device in daily use never gets logged out

  const { token, refreshInMs } = createQrToken(shop, Date.now(), branchId);
  res.set('Cache-Control', 'no-store').json({
    path: counterPath(shop, token),
    minBill: activeMinBill(shop),
    refreshInMs,
    /** Null: the shop never named its first branch, so there is nothing to tell apart. */
    branchName: branchId ? (await branchNames(shop, [branchId])).get(branchId) : shop.mainBranchName,
    shop: {
      name: shop.name,
      logoUrl: shop.logoUrl,
      rewardText: shop.rewardText,
      visitsRequired: shop.visitsRequired,
      rewardDays: shop.rewardDays,
    },
  });
};

/** The cashier saw a bill that is big enough: a QR for one customer. */
export const createBillQr: RequestHandler = async (req, res) => {
  const { shop, branchId } = await deviceService.getCounter(counterCookie.read(req));
  const { id, token } = await openBillQr(shop, branchId);
  res.status(201).json({ id, path: qrPath(shop.id, token), showForMs: BILL_QR_SHOW_MS });
};

export const getBillQr: RequestHandler = async (req, res) => {
  const { id } = billQrIdSchema.parse(req.params);
  const { shop } = await deviceService.getCounter(counterCookie.read(req));
  res.set('Cache-Control', 'no-store').json({ isScanned: await isBillQrScanned(shop.id, id) });
};

export const deleteBillQr: RequestHandler = async (req, res) => {
  const { id } = billQrIdSchema.parse(req.params);
  const { shop } = await deviceService.getCounter(counterCookie.read(req));
  await closeBillQr(shop.id, id);
  res.json({ ok: true });
};
