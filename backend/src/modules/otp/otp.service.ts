import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { staticOtpProvider } from './static-otp.provider';

const provider = staticOtpProvider;

// Many phones share one IP on Indian mobile networks, so the IP limits are looser.
const sendPerPhone = createLimiter('otp-send-phone', 5, 15);
const sendPerIp = createLimiter('otp-send-ip', 50, 15);
const wrongPerPhone = createLimiter('otp-wrong-phone', 5, 15);
const wrongPerIp = createLimiter('otp-wrong-ip', 50, 15);

export async function sendOtp(phone: string, ip: string): Promise<void> {
  await sendPerIp.use(ip);
  await sendPerPhone.use(phone);
  await provider.send(phone);
}

/** Throws unless `code` is correct for `phone`. */
export async function verifyOtp(phone: string, code: string, ip: string): Promise<void> {
  // Counted before checking, so many guesses sent at once cannot slip past the limit.
  await wrongPerIp.use(ip);
  await wrongPerPhone.use(phone);

  if (!(await provider.verify(phone, code))) {
    throw new AppError(400, 'WRONG_OTP', 'Wrong OTP. Please check and try again.');
  }

  await wrongPerIp.refund(ip);
  await wrongPerPhone.reset(phone);
}
