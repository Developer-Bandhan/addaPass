import { AppError } from '../../utils/app-error';
import { createSignedToken, readSignedToken } from '../../utils/tokens';
import { verifyOtp } from '../otp/otp.service';
import { createSession } from './owner-session.service';
import { Owner } from './owner.model';

const SIGNUP_PURPOSE = 'owner-signup';
const SIGNUP_MINUTES = 15;

export type LoginResult =
  | { isNew: false; owner: Owner; sessionToken: string }
  | { isNew: true; signupToken: string };

/** Logs in an existing owner. A new number gets a token to finish signing up with a name. */
export async function login(phone: string, code: string, ip: string): Promise<LoginResult> {
  await verifyOtp(phone, code, ip);

  const owner = await Owner.findOne({ where: { phone } });
  if (!owner) {
    return { isNew: true, signupToken: createSignedToken(SIGNUP_PURPOSE, phone, SIGNUP_MINUTES) };
  }
  return { isNew: false, owner, sessionToken: await createSession(owner.id) };
}

export async function signup(
  signupToken: string,
  name: string,
): Promise<{ owner: Owner; sessionToken: string }> {
  const phone = readSignedToken(SIGNUP_PURPOSE, signupToken);
  if (!phone) {
    throw new AppError(400, 'SIGNUP_EXPIRED', 'This took too long. Please log in again.');
  }
  // findOrCreate: a double tap on the button must not fail or create two owners.
  const [owner] = await Owner.findOrCreate({ where: { phone }, defaults: { phone, name } });
  return { owner, sessionToken: await createSession(owner.id) };
}
