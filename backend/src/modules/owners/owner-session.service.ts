import { Op } from 'sequelize';
import { createToken, hashToken } from '../../utils/tokens';
import { OwnerSession } from './owner-session.model';
import { Owner } from './owner.model';

export const SESSION_DAYS = 30;

/** Starts a session and returns the token for the cookie. */
export async function createSession(ownerId: string): Promise<string> {
  const now = new Date();
  await OwnerSession.destroy({ where: { ownerId, expiresAt: { [Op.lte]: now } } });

  const token = createToken();
  await OwnerSession.create({
    ownerId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000),
  });
  return token;
}

export async function findOwnerBySession(token: string): Promise<Owner | null> {
  const session = await OwnerSession.findOne({
    where: { tokenHash: hashToken(token), expiresAt: { [Op.gt]: new Date() } },
  });
  return session && Owner.findByPk(session.ownerId);
}

export async function deleteSession(token: string): Promise<void> {
  await OwnerSession.destroy({ where: { tokenHash: hashToken(token) } });
}

/** For the admin, when an owner lost a phone: logs the owner out everywhere. */
export const deleteAllSessions = (ownerId: string): Promise<number> =>
  OwnerSession.destroy({ where: { ownerId } });
