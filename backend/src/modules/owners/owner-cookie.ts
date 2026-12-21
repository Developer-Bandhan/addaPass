import { createSessionCookie } from '../../utils/session-cookie';
import { settingsNow } from '../settings/settings.service';

/** As long as the session (admin Settings, owner login days). */
export const ownerCookie = createSessionCookie('vc_owner', () => settingsNow().ownerLoginDays);
