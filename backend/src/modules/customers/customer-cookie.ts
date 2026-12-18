import { createSessionCookie } from '../../utils/session-cookie';

export const customerCookie = createSessionCookie('vc_customer', 365);
