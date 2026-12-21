import { createSessionCookie } from '../../utils/session-cookie';

import { settingsNow } from '../settings/settings.service';

/** As long as the login (admin Settings, customer login days). */
export const customerCookie = createSessionCookie('vc_customer', () => settingsNow().customerLoginDays);
