import type { Request, RequestHandler } from 'express';
import { ownerCookie } from '../modules/owners/owner-cookie';
import { checkAppLock } from '../modules/owners/owner-lock.service';
import type { OwnerSession } from '../modules/owners/owner-session.model';
import { findOwnerBySession } from '../modules/owners/owner-session.service';
import type { Owner } from '../modules/owners/owner.model';
import { AppError } from '../utils/app-error';

const logins = new WeakMap<Request, { owner: Owner; session: OwnerSession }>();

const notLoggedIn = () => new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');

function ownerLogin(checkLock: boolean): RequestHandler {
  return async (req, res, next) => {
    const token = ownerCookie.read(req);
    const found = token && (await findOwnerBySession(token));
    if (!found) throw notLoggedIn();
    if (found.isRenewed) ownerCookie.set(res, token);
    if (checkLock) await checkAppLock(found.session);
    logins.set(req, { owner: found.owner, session: found.session });
    next();
  };
}

/**
 * Lets the request through only with a valid owner session, and keeps that session going.
 * With the app lock on, the app must be unlocked too (423 APP_LOCKED).
 */
export const requireOwner = ownerLogin(true);

/** A logged-in owner, even with a locked app. Only for the app lock routes. */
export const requireOwnerEvenIfLocked = ownerLogin(false);

/** The logged-in owner. Only for routes that use requireOwner. */
export function currentOwner(req: Request): Owner {
  const login = logins.get(req);
  if (!login) throw notLoggedIn();
  return login.owner;
}

/** The owner's login on this phone. */
export function currentSession(req: Request): OwnerSession {
  const login = logins.get(req);
  if (!login) throw notLoggedIn();
  return login.session;
}
