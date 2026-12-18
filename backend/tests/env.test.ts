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
