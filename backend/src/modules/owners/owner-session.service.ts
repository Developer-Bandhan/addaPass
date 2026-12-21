import { Op } from 'sequelize';
import { createToken, hashToken } from '../../utils/tokens';
import { getSettings } from '../settings/settings.service';
import { OwnerSession } from './owner-session.model';
import { Owner } from './owner.model';

/**
 * An owner stays logged in while using the app: each use moves the end to N days later
 * (user decision, 2026-12-21; N is set in admin Settings, default 30). A phone not used for N
 * days, like a lost one, is logged out.
 */
const sessionMs = async () => (await getSettings()).ownerLoginDays * 24 * 60 * 60 * 1000;

/** Renew at most once an hour, not on every request. */
const RENEW_AFTER_MS = 60 * 60 * 1000;

/** Starts a session and returns the token for the cookie. */
export async function createSession(ownerId: string): Promise<string> {
  const now = new Date();
  await OwnerSession.destroy({ where: { ownerId, expiresAt: { [Op.lte]: now } } });

  const token = createToken();
  await OwnerSession.create({
    ownerId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + (await sessionMs())),
  });
  return token;
}

/**
 * The owner of a session that has not ended. `isRenewed` is true when its end just moved to 30
 * days from now, so the cookie should be sent again with the new end.
 */
export async function findOwnerBySession(
  token: string,
): Promise<{ owner: Owner; session: OwnerSession; isRenewed: boolean } | null> {
  const now = Date.now();
  const session = await OwnerSession.findOne({
    where: { tokenHash: hashToken(token), expiresAt: { [Op.gt]: new Date(now) } },
  });
  const owner = session && (await Owner.findByPk(session.ownerId));
  if (!owner) return null;

  // Also when the admin made logins shorter: the end then moves closer.
  const end = now + (await sessionMs());
  const isRenewed = Math.abs(session.expiresAt.getTime() - end) > RENEW_AFTER_MS;
  if (isRenewed) await session.update({ expiresAt: new Date(end) });
  return { owner, session, isRenewed };
}

export async function deleteSession(token: string): Promise<void> {
  await OwnerSession.destroy({ where: { tokenHash: hashToken(token) } });
}

/** For the admin, when an owner lost a phone: logs the owner out everywhere. */
export const deleteAllSessions = (ownerId: string): Promise<number> =>
  OwnerSession.destroy({ where: { ownerId } });
