import { createSessionCookie } from '../../utils/session-cookie';

export const GATE_DAYS = 180;
export const SESSION_DAYS = 1;

/** Says that this device opened the secret link. It does not log anyone in. */
export const gateCookie = createSessionCookie('vc_gate', GATE_DAYS);

export const adminCookie = createSessionCookie('vc_admin', SESSION_DAYS);
