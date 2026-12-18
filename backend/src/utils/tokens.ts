import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';

/** A random token for a cookie. Only its hash may be stored in the database. */
export const createToken = (): string => randomBytes(32).toString('base64url');

export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

const sign = (payload: string): string =>
  createHmac('sha256', env.authSecret).update(payload).digest('base64url');

/** A token that proves this server confirmed `subject` (a phone number, for example) for `purpose`. */
export function createSignedToken(purpose: string, subject: string, minutes: number): string {
  const payload = `${purpose}.${subject}.${Date.now() + minutes * 60_000}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the subject, or null if the token is invalid, expired or made for something else. */
export function readSignedToken(purpose: string, token: string): string | null {
  const [tokenPurpose, subject, expires, signature, ...rest] = token.split('.');
  if (!tokenPurpose || !subject || !expires || !signature || rest.length > 0) return null;
  if (!safeEqual(signature, sign(`${tokenPurpose}.${subject}.${expires}`))) return null;
  return tokenPurpose === purpose && Number(expires) > Date.now() ? subject : null;
}
