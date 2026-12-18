import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from '../../utils/tokens';

export const QR_WINDOW_MS = 30_000;

interface QrShop {
  id: string;
  qrSecret: string;
}

const currentWindow = (now: number) => Math.floor(now / QR_WINDOW_MS);

const sign = (shop: QrShop, window: string, nonce: string) =>
  createHmac('sha256', shop.qrSecret).update(`${shop.id}.${window}.${nonce}`).digest('base64url');

/**
 * The token inside the counter QR: window.nonce.signature. The random nonce makes every call give
 * a different QR, so the counter can change it at any time. Earlier ones still expire by their window.
 */
export function createQrToken(
  shop: QrShop,
  now = Date.now(),
): { token: string; refreshInMs: number } {
  const window = currentWindow(now);
  const nonce = randomBytes(3).toString('base64url');
  return {
    token: `${window}.${nonce}.${sign(shop, String(window), nonce)}`,
    refreshInMs: (window + 1) * QR_WINDOW_MS - now,
  };
}

/** True only for this shop's token from the current or previous 30 seconds. */
export function isQrTokenValid(shop: QrShop, token: string, now = Date.now()): boolean {
  const [window = '', nonce = '', signature = '', ...rest] = token.split('.');
  if (rest.length > 0) return false;
  const current = currentWindow(now);
  if (window !== String(current) && window !== String(current - 1)) return false;
  return safeEqual(signature, sign(shop, window, nonce));
}
