import { createSessionCookie } from '../../utils/session-cookie';

/** The login of a counter screen or a staff phone. */
export const counterCookie = createSessionCookie('vc_counter', 365);
