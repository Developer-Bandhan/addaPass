import { env } from '../../config/env';
import { safeEqual } from '../../utils/tokens';
import type { OtpProvider } from './otp.provider';

/** Testing only: no SMS is sent and one fixed code works for every number. */
export const staticOtpProvider: OtpProvider = {
  sendsSms: false,
  async send() {
    return null;
  },
  async verify(_phone, code) {
    return safeEqual(code, env.otp.staticCode);
  },
};
