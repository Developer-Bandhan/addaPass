import type { Request, RequestHandler } from 'express';
import { ownerCookie } from '../modules/owners/owner-cookie';
import { findOwnerBySession } from '../modules/owners/owner-session.service';
import type { Owner } from '../modules/owners/owner.model';
import { AppError } from '../utils/app-error';

const owners = new WeakMap<Request, Owner>();

const notLoggedIn = () => new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');

/** Lets the request through only with a valid owner session. */
export const requireOwner: RequestHandler = async (req, _res, next) => {
  const token = ownerCookie.read(req);
  const owner = token && (await findOwnerBySession(token));
  if (!owner) throw notLoggedIn();
  owners.set(req, owner);
  next();
};

/** The logged-in owner. Only for routes that use requireOwner. */
export function currentOwner(req: Request): Owner {
  const owner = owners.get(req);
  if (!owner) throw notLoggedIn();
  return owner;
}
