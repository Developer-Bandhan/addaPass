import { AppError } from '../../utils/app-error';
import type { SmsReceipt, SmsSender } from './otp.provider';

const API = 'https://otpflow.in';

/**
 * Sends the code by SMS through otpflow.in. Each SMS costs money from the wallet there.
 * `request` is replaced in tests, so tests never send a real SMS.
 */
export function createOtpFlowSender(apiKey: string, request: typeof fetch = fetch): SmsSender {
  return async (phone, code, minutes) => {
    let res: Response;
    try {
      res = await request(`${API}/send-otp`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ number: phone, purpose: 'AddaPass login', otp: code, ttl: minutes }),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      console.error('OTP Flow did not answer:', err instanceof Error ? err.message : err);
      throw notSent();
    }
    if (res.ok) return readReceipt(res);

    const text = await res.text();
    // Never log the request: it has the code. The answer does not.
    console.error(`OTP Flow answered ${res.status}: ${text.slice(0, 300)}`);
    if (res.status === 429) {
      throw new AppError(429, 'TOO_MANY_TRIES', 'Too many codes for this number. Please wait a few minutes.');
    }
    if (res.status === 502 || res.status === 422) {
      throw new AppError(502, 'SMS_FAILED', 'Could not send the SMS. Check the number and try again.');
    }
    // 401, 402 (wallet empty), 403 and others: our side. The log above says which.
    throw notSent();
  };
}

const numberOrNull = (value: unknown) => (typeof value === 'number' && value >= 0 ? value : null);

/** The SMS is on its way, so an answer that cannot be read must not fail the login. */
async function readReceipt(res: Response): Promise<SmsReceipt> {
  const body = (await res.json().catch(() => null)) as { cost?: unknown; balance?: unknown } | null;
  return { cost: numberOrNull(body?.cost), balance: numberOrNull(body?.balance) };
}

const notSent = () =>
  new AppError(503, 'OTP_NOT_SENT', 'Could not send the OTP right now. Please try again in a few minutes.');

/** Money left in the OTP Flow wallet, in rupees, or null when it cannot be read. Costs nothing. */
export async function getOtpFlowBalance(
  apiKey: string,
  request: typeof fetch = fetch,
): Promise<number | null> {
  try {
    const res = await request(`${API}/balance`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const { balance } = (await res.json()) as { balance?: unknown };
    return typeof balance === 'number' ? balance : null;
  } catch {
    return null;
  }
}
