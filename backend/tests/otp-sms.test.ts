import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { sequelize } from '../src/database';
import { OtpCode } from '../src/modules/otp/otp.model';
import { createOtpFlowSender } from '../src/modules/otp/otpflow.sender';
import { createSmsOtpProvider } from '../src/modules/otp/sms-otp.provider';

const OTP_WRONG_TRIES = 3; // the default in admin Settings
import { clearDatabase } from './helpers';

// No real SMS: the sender and the OTP Flow API are fakes here.
const PHONE = '9811111111';

beforeEach(() => clearDatabase());
afterAll(() => sequelize.close());

function fakeSms() {
  const sent: { phone: string; code: string; minutes: number }[] = [];
  const provider = createSmsOtpProvider(async (phone, code, minutes) => {
    sent.push({ phone, code, minutes });
    return { cost: 0.7, balance: 99.3 };
  });
  return { sent, provider, lastCode: () => sent.at(-1)!.code };
}

describe('codes made by the server', () => {
  test('sends a 4-digit code that works once, and keeps only its hash', async () => {
    const { sent, provider, lastCode } = fakeSms();
    await provider.send(PHONE);
    expect(sent).toEqual([{ phone: PHONE, code: expect.stringMatching(/^\d{4}$/), minutes: 10 }]);
    const row = (await OtpCode.findByPk(PHONE))!;
    expect(row.codeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.codeHash).not.toContain(lastCode());

    const results = await Promise.all([1, 2, 3].map(() => provider.verify(PHONE, lastCode())));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await provider.verify(PHONE, lastCode())).toBe(false);
  });

  test('a new code replaces the old one, and a code is only for its number', async () => {
    const { provider, lastCode } = fakeSms();
    await provider.send(PHONE);
    const first = lastCode();
    await provider.send(PHONE);
    if (first !== lastCode()) expect(await provider.verify(PHONE, first)).toBe(false);
    expect(await provider.verify('9822222222', lastCode())).toBe(false);
    expect(await provider.verify(PHONE, lastCode())).toBe(true);
  });

  test(`after ${OTP_WRONG_TRIES} wrong codes even the right one stops working`, async () => {
    const { provider, lastCode } = fakeSms();
    await provider.send(PHONE);
    const wrong = lastCode() === '0000' ? '1111' : '0000';
    for (let i = 0; i < OTP_WRONG_TRIES; i++) expect(await provider.verify(PHONE, wrong)).toBe(false);
    expect(await provider.verify(PHONE, lastCode())).toBe(false);
  });

  test('an old code does not work', async () => {
    const { provider, lastCode } = fakeSms();
    await provider.send(PHONE);
    await OtpCode.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { phone: PHONE } });
    expect(await provider.verify(PHONE, lastCode())).toBe(false);
  });
});

describe('OTP Flow', () => {
  function fakeApi(status: number, body: object = { success: status === 200 }) {
    const calls: { url: string; init: RequestInit }[] = [];
    const request = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify(body), { status });
    }) as typeof fetch;
    return { calls, send: createOtpFlowSender('otpf_test', request) };
  }

  test('sends our code with the key', async () => {
    const { calls, send } = fakeApi(200);
    await send(PHONE, '0427', 10);
    expect(calls[0]!.url).toBe('https://otpflow.in/send-otp');
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe('Bearer otpf_test');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      number: PHONE,
      purpose: 'AddaPass login',
      otp: '0427',
      ttl: 10,
    });
  });

  test('says what the SMS cost and what is left, and an unreadable answer does not fail', async () => {
    const { send } = fakeApi(200, { success: true, cost: 0.6, balance: 99.4 });
    expect(await send(PHONE, '1234', 10)).toEqual({ cost: 0.6, balance: 99.4 });
    const odd = createOtpFlowSender('otpf_test', (async () => new Response('ok')) as typeof fetch);
    expect(await odd(PHONE, '1234', 10)).toEqual({ cost: null, balance: null });
  });

  test('its errors become messages the user can read', async () => {
    await expect(fakeApi(402).send(PHONE, '1234', 10)).rejects.toMatchObject({ code: 'OTP_NOT_SENT' });
    await expect(fakeApi(401).send(PHONE, '1234', 10)).rejects.toMatchObject({ code: 'OTP_NOT_SENT' });
    await expect(fakeApi(502).send(PHONE, '1234', 10)).rejects.toMatchObject({ code: 'SMS_FAILED' });
    await expect(fakeApi(429).send(PHONE, '1234', 10)).rejects.toMatchObject({ status: 429 });
    const down = createOtpFlowSender('otpf_test', (async () => {
      throw new Error('offline');
    }) as typeof fetch);
    await expect(down(PHONE, '1234', 10)).rejects.toMatchObject({ code: 'OTP_NOT_SENT' });
  });
});
