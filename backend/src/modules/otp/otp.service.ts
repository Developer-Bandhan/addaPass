import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { logAction } from '../billing/admin-billing.service';
import { OtpSettings } from './otp.model';
import { createOtpFlowSender, getOtpFlowBalance } from './otpflow.sender';
import type { OtpProvider } from './otp.provider';
import { createSmsOtpProvider } from './sms-otp.provider';
import { staticOtpProvider } from './static-otp.provider';

/** null when no SMS company is set up on the server: then only the fixed code works. */
const smsProvider: OtpProvider | null =
  env.otp.provider === 'otpflow'
    ? createSmsOtpProvider(createOtpFlowSender(env.otp.otpflowApiKey))
    : null;

/** The admin's switch, read each time so a change works at once. */
async function usesTestCode(): Promise<boolean> {
  if (!smsProvider) return true;
  if (!env.otp.testCodeAllowed) return false;
  return (await OtpSettings.findByPk(1, { rejectOnEmpty: true })).useTestCode;
}

const currentProvider = async (): Promise<OtpProvider> =>
  (await usesTestCode()) ? staticOtpProvider : smsProvider!;

const DAY = 24 * 60;

// Many phones share one IP on Indian mobile networks, so the IP limits are looser.
const sendPerPhone = createLimiter('otp-send-phone', 5, 15);
const sendPerIp = createLimiter('otp-send-ip', 50, 15);
const wrongPerPhone = createLimiter('otp-wrong-phone', 5, 15);
const wrongPerIp = createLimiter('otp-wrong-ip', 50, 15);
// Only for real SMS, which cost money. A faked IP address gets past the IP limit, not these.
const smsPerPhoneDay = createLimiter('otp-sms-phone-day', 10, DAY);
const smsPerDay = createLimiter('otp-sms-day', env.otp.dailyLimit, DAY);

export async function sendOtp(phone: string, ip: string): Promise<void> {
  await sendPerIp.use(ip);
  await sendPerPhone.use(phone);
  const provider = await currentProvider();
  if (provider.sendsSms) {
    await smsPerPhoneDay.use(phone);
    try {
      await smsPerDay.use('all');
    } catch (err) {
      await smsPerPhoneDay.refund(phone);
      if (!(err instanceof AppError && err.status === 429)) throw err;
      console.error(`OTP: the daily limit of ${env.otp.dailyLimit} SMS is reached (OTP_DAILY_LIMIT)`);
      throw new AppError(503, 'OTP_PAUSED', 'We cannot send codes right now. Please try again later.');
    }
  }
  try {
    await provider.send(phone);
  } catch (err) {
    // A code that did not go out does not count against the day.
    if (provider.sendsSms) {
      await smsPerPhoneDay.refund(phone);
      await smsPerDay.refund('all');
    }
    throw err;
  }
}

/** Throws unless `code` is correct for `phone`. */
export async function verifyOtp(phone: string, code: string, ip: string): Promise<void> {
  // Counted before checking, so many guesses sent at once cannot slip past the limit.
  await wrongPerIp.use(ip);
  await wrongPerPhone.use(phone);

  if (!(await (await currentProvider()).verify(phone, code))) {
    throw new AppError(400, 'WRONG_OTP', 'Wrong OTP. Please check and try again.');
  }

  await wrongPerIp.refund(ip);
  await wrongPerPhone.reset(phone);
}

// --- admin ---

/** For the admin panel. The fixed code itself is never sent to the browser. */
export async function getOtpMode() {
  return {
    useTestCode: await usesTestCode(),
    /** False: no SMS company on the server, so the test code cannot be turned off. */
    canSendSms: smsProvider !== null,
    /** False in production without ALLOW_STATIC_OTP=true. */
    canUseTestCode: env.otp.testCodeAllowed,
    /** Rupees left for SMS, or null when unknown. */
    smsBalance: smsProvider ? await getOtpFlowBalance(env.otp.otpflowApiKey) : null,
    smsPerDay: env.otp.dailyLimit,
  };
}

export async function setUseTestCode(useTestCode: boolean): Promise<void> {
  if (!useTestCode && !smsProvider) {
    throw new AppError(
      409,
      'SMS_NOT_SET_UP',
      'SMS is not set up on the server yet (OTP_PROVIDER and OTPFLOW_API_KEY).',
    );
  }
  if (useTestCode && !env.otp.testCodeAllowed) {
    throw new AppError(
      409,
      'TEST_CODE_NOT_ALLOWED',
      'The test code is not allowed on this server (ALLOW_STATIC_OTP).',
    );
  }
  await OtpSettings.update({ useTestCode }, { where: { id: 1 } });
  await logAction(
    null,
    useTestCode ? 'Login: turned the test code on (no SMS)' : 'Login: turned real SMS codes on',
  );
}
