import { createSessionCookie } from '../../utils/session-cookie';
import { SESSION_DAYS } from './owner-session.service';

export const ownerCookie = createSessionCookie('vc_owner', SESSION_DAYS);
