import type { CookieOptions, Request, Response } from 'express';
import { env } from '../config/env';

export interface SessionCookie {
  set(res: Response, token: string): void;
  clear(res: Response): void;
  read(req: Request): string | null;
}

/** A login cookie that page scripts cannot read. */
export function createSessionCookie(name: string, days: number | (() => number)): SessionCookie {
  const options: CookieOptions = {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax',
    path: '/',
  };
  return {
    set(res, token) {
      const length = typeof days === 'number' ? days : days();
      res.cookie(name, token, { ...options, maxAge: length * 24 * 60 * 60 * 1000 });
    },
    clear(res) {
      res.clearCookie(name, options);
    },
    read(req) {
      const token: unknown = req.cookies?.[name];
      return typeof token === 'string' && token ? token : null;
    },
  };
}
