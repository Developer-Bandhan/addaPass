import type { Request } from 'express';
import { createSessionCookie } from '../../utils/session-cookie';
import { PENDING_MINUTES } from './pending-visit.service';
import type { JoinSource } from './visit.service';

export const pendingCookie = createSessionCookie('vc_pending', PENDING_MINUTES / (24 * 60));

export const joinSource = (req: Request, type: JoinSource['type']): JoinSource =>
  type === 'scan' ? { type, pendingToken: pendingCookie.read(req) } : { type };
