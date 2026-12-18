import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from '../../utils/tokens';

// The 6-digit codes of Google Authenticator and similar apps (RFC 6238).

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

/** A new key in base32, the form that authenticator apps understand. */
export const createTotpSecret = (): string =>
  Array.from(randomBytes(32), (byte) => ALPHABET[byte % 32]).join('');

function decodeBase32(text: string): Buffer {
  const bits = Array.from(text, (c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
}

export const currentStep = (now = Date.now()): number => Math.floor(now / 1000 / STEP_SECONDS);

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = hash[hash.length - 1]! & 15;
  const number = (hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, '0');
}

/** The time step of a correct code, or null. A phone clock may be 30 seconds wrong. */
export function findTotpStep(secret: string, code: string): number | null {
  const now = currentStep();
  return [now, now - 1, now + 1].find((step) => safeEqual(totpCode(secret, step), code)) ?? null;
}

/** What the QR for the authenticator app contains. */
export const totpUrl = (secret: string): string =>
  `otpauth://totp/AddaPass:Admin?secret=${secret}&issuer=AddaPass`;
