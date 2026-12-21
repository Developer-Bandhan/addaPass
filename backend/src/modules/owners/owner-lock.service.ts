import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { getSettings } from '../settings/settings.service';
import { OwnerPasskey } from './owner-passkey.model';
import type { OwnerSession } from './owner-session.model';
import type { Owner } from './owner.model';

/**
 * App lock (user decision, 2026-12-21): the owner can lock the app on a phone with its
 * fingerprint or Face ID, through passkeys (WebAuthn). Free, and works on iPhone and Android.
 * After an unlock the app stays open while it is used; N minutes without use lock it again
 * (admin Settings, default 5). Leaving the app locks it at once (the app asks for that).
 */
const unlockMs = async () => (await getSettings()).ownerLockMinutes * 60 * 1000;

/** Move the end of the open time at most every 30 seconds, not on every request. */
const EXTEND_AFTER_MS = 30 * 1000;

/** The site the phone sees, from the browser's Origin header. Passkeys belong to one site. */
export interface Site {
  origin: string;
  rpID: string;
}

const locked = () => new AppError(423, 'APP_LOCKED', 'Unlock the app to go on.');
const notChecked = () =>
  new AppError(400, 'LOCK_NOT_CHECKED', 'Could not check your fingerprint or face. Please try again.');

export const isLockOn = (session: OwnerSession): boolean => session.lockPasskeyId !== null;

export const isLocked = (session: OwnerSession, now = Date.now()): boolean =>
  isLockOn(session) && !(session.unlockedUntil && session.unlockedUntil.getTime() > now);

/**
 * For every owner request: refuses a locked app, and keeps an unlocked one open while it is used.
 */
export async function checkAppLock(session: OwnerSession): Promise<void> {
  if (!isLockOn(session)) return;
  const now = Date.now();
  if (isLocked(session, now)) throw locked();
  const open = await unlockMs();
  if (session.unlockedUntil!.getTime() < now + open - EXTEND_AFTER_MS) {
    await session.update({ unlockedUntil: new Date(now + open) });
  }
}

export const lockStatus = (session: OwnerSession) => ({
  isOn: isLockOn(session),
  isLocked: isLocked(session),
});

/** Step 1 of turning the lock on: what the phone needs to make a passkey. */
export async function setupOptions(
  owner: Owner,
  session: OwnerSession,
  site: Site,
): Promise<PublicKeyCredentialCreationOptionsJSON> {
  if (isLocked(session)) throw locked();
  const options = await generateRegistrationOptions({
    rpName: 'AddaPass',
    rpID: site.rpID,
    userID: new TextEncoder().encode(owner.id),
    userName: owner.phone,
    userDisplayName: owner.name,
    attestationType: 'none',
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'preferred',
      userVerification: 'required',
    },
  });
  await session.update({ lockChallenge: options.challenge });
  return options;
}

/** Step 2: checks the new passkey and turns the lock on for this login. */
export async function finishSetup(
  owner: Owner,
  session: OwnerSession,
  site: Site,
  response: RegistrationResponseJSON,
): Promise<void> {
  if (isLocked(session)) throw locked();
  const expectedChallenge = session.lockChallenge;
  if (!expectedChallenge) throw notChecked();
  await session.update({ lockChallenge: null });

  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: site.origin,
    expectedRPID: site.rpID,
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) throw notChecked();

  const { credential } = result.registrationInfo;
  await sequelize.transaction(async (transaction) => {
    await deleteUnusedPasskeys(owner.id, transaction);
    const passkey = await OwnerPasskey.create(
      {
        ownerId: owner.id,
        credentialId: credential.id,
        publicKey: Buffer.from(credential.publicKey).toString('base64url'),
        counter: credential.counter,
        transports: credential.transports ?? [],
        lastUsedAt: new Date(),
      },
      { transaction },
    );
    await session.update(
      { lockPasskeyId: passkey.id, unlockedUntil: new Date(Date.now() + (await unlockMs())) },
      { transaction },
    );
  });
}

async function lockPasskey(session: OwnerSession): Promise<OwnerPasskey> {
  const passkey = session.lockPasskeyId && (await OwnerPasskey.findByPk(session.lockPasskeyId));
  if (!passkey) throw new AppError(400, 'LOCK_OFF', 'The app lock is off.');
  return passkey;
}

/** Step 1 of unlocking: a challenge for this phone's passkey. */
export async function unlockOptions(
  session: OwnerSession,
  site: Site,
): Promise<PublicKeyCredentialRequestOptionsJSON> {
  const passkey = await lockPasskey(session);
  const options = await generateAuthenticationOptions({
    rpID: site.rpID,
    allowCredentials: [{ id: passkey.credentialId, transports: passkey.transports as never }],
    userVerification: 'required',
  });
  await session.update({ lockChallenge: options.challenge });
  return options;
}

/** Step 2: checks the fingerprint / face answer and opens the app. */
export async function unlock(
  session: OwnerSession,
  site: Site,
  response: AuthenticationResponseJSON,
): Promise<void> {
  const passkey = await lockPasskey(session);
  const expectedChallenge = session.lockChallenge;
  if (!expectedChallenge || response.id !== passkey.credentialId) throw notChecked();
  await session.update({ lockChallenge: null });

  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: site.origin,
    expectedRPID: site.rpID,
    credential: {
      id: passkey.credentialId,
      publicKey: Uint8Array.from(Buffer.from(passkey.publicKey, 'base64url')),
      counter: passkey.counter,
      transports: passkey.transports as never,
    },
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) throw notChecked();

  await passkey.update({ counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() });
  await session.update({ unlockedUntil: new Date(Date.now() + (await unlockMs())) });
}

/** "Lock now": the next use asks for the fingerprint or face again. */
export async function lockNow(session: OwnerSession): Promise<void> {
  if (!isLockOn(session)) throw new AppError(400, 'LOCK_OFF', 'The app lock is off.');
  await session.update({ unlockedUntil: null });
}

/** Turns the lock off on this phone. Only from an unlocked app. */
export async function turnOff(owner: Owner, session: OwnerSession): Promise<void> {
  if (isLocked(session)) throw locked();
  await sequelize.transaction(async (transaction) => {
    await session.update(
      { lockPasskeyId: null, unlockedUntil: null, lockChallenge: null },
      { transaction },
    );
    await deleteUnusedPasskeys(owner.id, transaction);
  });
}

/** Passkeys of logins that ended, or of a lock that was turned off. */
async function deleteUnusedPasskeys(
  ownerId: string,
  transaction: Transaction,
): Promise<void> {
  await sequelize.query(
    `DELETE FROM owner_passkeys p WHERE p.owner_id = :ownerId
       AND NOT EXISTS (SELECT 1 FROM owner_sessions s WHERE s.lock_passkey_id = p.id)`,
    { replacements: { ownerId }, type: QueryTypes.DELETE, transaction },
  );
}
