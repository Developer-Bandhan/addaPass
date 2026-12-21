import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../database';
import { logAction } from '../billing/admin-billing.service';
import { getSettings } from '../settings/settings.service';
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
// As many wrong codes in 15 minutes as one code allows block the number (admin Settings).
const wrongPerPhone = createLimiter('otp-wrong-phone', async () => (await getSettings()).otpWrongTries, 15);
const wrongPerIp = createLimiter('otp-wrong-ip', 50, 15);
// Only for real SMS, which cost money. A faked IP address gets past the IP limit, not these.
const smsPerPhoneDay = createLimiter('otp-sms-phone-day', async () => (await getSettings()).smsPerPhoneDay, DAY);
const smsPerDay = createLimiter('otp-sms-day', async () => (await getSettings()).smsPerDay, DAY);

/** Who asked for a code, for the SMS numbers in the admin panel. */
export type OtpFor = { purpose: 'owner' } | { purpose: 'customer'; shopId: string | null };

export async function sendOtp(phone: string, ip: string, asker: OtpFor): Promise<void> {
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
      console.error(`OTP: the daily limit of ${(await getSettings()).smsPerDay} SMS is reached (admin Settings)`);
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
  await recordSend(phone, asker, provider.sendsSms);
}

/** A shop id from the browser is only a hint: one that does not exist is left out. */
async function recordSend(phone: string, asker: OtpFor, isSms: boolean): Promise<void> {
  await sequelize.query(
    `INSERT INTO otp_sends (phone, purpose, shop_id, is_sms)
     VALUES (:phone, :purpose, (SELECT id FROM shops WHERE id = :shopId), :isSms)`,
    {
      replacements: {
        phone,
        purpose: asker.purpose,
        shopId: asker.purpose === 'customer' ? asker.shopId : null,
        isSms,
      },
      type: QueryTypes.INSERT,
    },
  );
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
    smsPerDay: (await getSettings()).smsPerDay,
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

/** Midnight in India, where the shops are. */
const INDIA_DAY_START = `date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata'`;

export interface SmsRow {
  /** Null for codes that belong to no shop: see `without`. */
  shopId: string | null;
  shopName: string | null;
  /** owner: a new owner signing up. customer: a customer logging in on My cards. */
  without: 'owner' | 'customer' | null;
  todayOwner: number;
  todayCustomer: number;
  monthOwner: number;
  monthCustomer: number;
}

/**
 * How many login codes went out, today (from midnight in India) and in 30 days, per shop.
 * Real SMS, or with `testCode` the ones that used the test code. An owner's code counts for the
 * owner's shop; a customer's for the shop being joined.
 */
export async function getSmsNumbers(testCode: boolean) {
  const replacements = { isSms: !testCode };
  const sends = `
    SELECT x.purpose, x.created_at,
      COALESCE(x.shop_id, (SELECT s.id FROM owners o JOIN shops s ON s.owner_id = o.id
                           WHERE x.purpose = 'owner' AND o.phone = x.phone
                           ORDER BY s.created_at LIMIT 1)) AS shop
    FROM otp_sends x
    WHERE x.created_at > now() - interval '30 days' AND x.is_sms = :isSms`;
  const today = `x.created_at >= ${INDIA_DAY_START}`;
  const [rows, [totals]] = await Promise.all([
    sequelize.query<SmsRow>(
      `SELECT x.shop AS "shopId", sh.name AS "shopName",
         CASE WHEN x.shop IS NULL THEN x.purpose END AS "without",
         (count(*) FILTER (WHERE ${today} AND x.purpose = 'owner'))::int AS "todayOwner",
         (count(*) FILTER (WHERE ${today} AND x.purpose = 'customer'))::int AS "todayCustomer",
         (count(*) FILTER (WHERE x.purpose = 'owner'))::int AS "monthOwner",
         (count(*) FILTER (WHERE x.purpose = 'customer'))::int AS "monthCustomer"
       FROM (${sends}) x LEFT JOIN shops sh ON sh.id = x.shop
       GROUP BY x.shop, sh.name, CASE WHEN x.shop IS NULL THEN x.purpose END
       ORDER BY count(*) FILTER (WHERE ${today}) DESC, count(*) DESC, sh.name
       LIMIT 200`,
      { replacements, type: QueryTypes.SELECT },
    ),
    sequelize.query<{ today: number; month: number }>(
      `SELECT (count(*) FILTER (WHERE ${today}))::int AS today, count(*)::int AS month
       FROM (${sends}) x`,
      { replacements, type: QueryTypes.SELECT },
    ),
  ]);
  return { today: totals!.today, month: totals!.month, limitPerDay: (await getSettings()).smsPerDay, rows };
}
