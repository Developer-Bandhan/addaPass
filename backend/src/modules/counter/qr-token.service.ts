import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from '../../utils/tokens';

export const QR_WINDOW_MS = 30_000;

interface QrShop {
  id: string;
  qrSecret: string;
}

const currentWindow = (now: number) => Math.floor(now / QR_WINDOW_MS);

const sign = (shop: QrShop, payload: string) =>
  createHmac('sha256', shop.qrSecret).update(`${shop.id}.${payload}`).digest('base64url');

/**
 * The token inside the counter QR: window.nonce.signature, or window.nonce.branch.signature in a
 * branch that is not the first. The random nonce makes every call give
 * a different QR, so the counter can change it at any time. Earlier ones still expire by their window.
 */
export function createQrToken(
  shop: QrShop,
  now = Date.now(),
  branchId: string | null = null,
): { token: string; refreshInMs: number } {
  const window = currentWindow(now);
  const nonce = randomBytes(3).toString('base64url');
  const payload = [window, nonce, ...(branchId ? [branchId] : [])].join('.');
  return {
    token: `${payload}.${sign(shop, payload)}`,
    refreshInMs: (window + 1) * QR_WINDOW_MS - now,
  };
}

/** The branch of a good token, or null for one that is not this shop's or older than the previous 30 seconds. */
export function readQrToken(
  shop: QrShop,
  token: string,
  now = Date.now(),
): { branchId: string | null } | null {
  const parts = token.split('.');
  if (parts.length !== 3 && parts.length !== 4) return null;
  const signature = parts.pop()!;
  const [window, , branchId = null] = parts;
  const current = currentWindow(now);
  if (window !== String(current) && window !== String(current - 1)) return null;
  return safeEqual(signature, sign(shop, parts.join('.'))) ? { branchId } : null;
}

export const isQrTokenValid = (shop: QrShop, token: string, now = Date.now()): boolean =>
  readQrToken(shop, token, now) !== null;
