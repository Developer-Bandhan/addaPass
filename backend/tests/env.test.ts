import { afterEach, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const loadInProduction = async (allow: string, allowTestPayment = 'true') => {
  vi.resetModules();
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('ALLOW_STATIC_OTP', allow);
  vi.stubEnv('ALLOW_TEST_PAYMENT', allowTestPayment);
  return import('../src/config/env.js');
};

test('production refuses to start with the static OTP', async () => {
  await expect(loadInProduction('false')).rejects.toThrow('static OTP');
});

test('the static OTP can be allowed on purpose', async () => {
  expect((await loadInProduction('true')).env.isProduction).toBe(true);
});

test('production refuses to start with the test payment', async () => {
  await expect(loadInProduction('true', 'false')).rejects.toThrow('test payment');
});

test('Razorpay needs both keys, and an empty line counts as not set', async () => {
  vi.resetModules();
  vi.stubEnv('PAYMENT_PROVIDER', 'razorpay');
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_abc');
  vi.stubEnv('RAZORPAY_KEY_SECRET', '');
  await expect(import('../src/config/env.js')).rejects.toThrow('RAZORPAY_KEY_SECRET');

  vi.resetModules();
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret');
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
  const { env } = await import('../src/config/env.js');
  expect(env.razorpay).toEqual({ keyId: 'rzp_test_abc', keySecret: 'secret', webhookSecret: '' });

  vi.resetModules();
  vi.stubEnv('RAZORPAY_KEY_ID', 'pk_live_abc');
  await expect(import('../src/config/env.js')).rejects.toThrow('rzp_test_');
});

test('OTP Flow needs its key, and the fixed code is always needed for the admin switch', async () => {
  vi.resetModules();
  vi.stubEnv('OTP_PROVIDER', 'otpflow');
  vi.stubEnv('OTPFLOW_API_KEY', '');
  await expect(import('../src/config/env.js')).rejects.toThrow('OTPFLOW_API_KEY');

  vi.resetModules();
  vi.stubEnv('OTPFLOW_API_KEY', 'otpf_abc');
  const { env } = await import('../src/config/env.js');
  expect(env.otp).toMatchObject({ provider: 'otpflow', staticCode: '1234', otpflowApiKey: 'otpf_abc' });

  vi.resetModules();
  vi.stubEnv('STATIC_OTP', '');
  await expect(import('../src/config/env.js')).rejects.toThrow('STATIC_OTP');
});

test('the server does not start without NODE_ENV, so a live server cannot fall into development', async () => {
  vi.resetModules();
  // Empty, like "NODE_ENV=" in the file: .env does not fill a variable that is already there.
  vi.stubEnv('NODE_ENV', '');
  await expect(import('../src/config/env.js')).rejects.toThrow('Set NODE_ENV to development, test or production');
});
