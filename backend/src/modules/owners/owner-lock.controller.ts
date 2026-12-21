import type { Request, RequestHandler } from 'express';
import { currentOwner, currentSession } from '../../middleware/require-owner';
import { AppError } from '../../utils/app-error';
import * as lockService from './owner-lock.service';
import { setupSchema, unlockSchema } from './owner-lock.validation';

/**
 * The site the browser is on. A passkey made on one site does not work on another, and the
 * browser signs this origin, so a different Origin header only makes the check fail.
 */
function siteOf(req: Request): lockService.Site {
  const origin = req.get('origin');
  let url: URL | null = null;
  try {
    url = origin ? new URL(origin) : null;
  } catch {
    url = null;
  }
  if (!url) throw new AppError(400, 'NO_ORIGIN', 'Please open the app in a browser.');
  return { origin: url.origin, rpID: url.hostname };
}

export const getLock: RequestHandler = (req, res) => {
  res.json(lockService.lockStatus(currentSession(req)));
};

export const setupOptions: RequestHandler = async (req, res) => {
  res.json(await lockService.setupOptions(currentOwner(req), currentSession(req), siteOf(req)));
};

export const setup: RequestHandler = async (req, res) => {
  const { response } = setupSchema.parse(req.body);
  const session = currentSession(req);
  await lockService.finishSetup(currentOwner(req), session, siteOf(req), response);
  res.json(lockService.lockStatus(session));
};

export const unlockOptions: RequestHandler = async (req, res) => {
  res.json(await lockService.unlockOptions(currentSession(req), siteOf(req)));
};

export const unlock: RequestHandler = async (req, res) => {
  const { response } = unlockSchema.parse(req.body);
  const session = currentSession(req);
  await lockService.unlock(session, siteOf(req), response);
  res.json(lockService.lockStatus(session));
};

export const lockNow: RequestHandler = async (req, res) => {
  const session = currentSession(req);
  await lockService.lockNow(session);
  res.json(lockService.lockStatus(session));
};

export const turnOff: RequestHandler = async (req, res) => {
  const session = currentSession(req);
  await lockService.turnOff(currentOwner(req), session);
  res.json(lockService.lockStatus(session));
};
