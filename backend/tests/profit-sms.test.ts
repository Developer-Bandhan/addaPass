import request from 'supertest';
import { QueryTypes, type Sequelize } from 'sequelize';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';

// The app with SMS switched on, and a fake OTP Flow: no real SMS is sent.
let app: Parameters<typeof request>[0];
let db: Sequelize;
let answer: object = {};

beforeAll(async () => {
  vi.resetModules();
  vi.stubEnv('OTP_PROVIDER', 'otpflow');
  vi.stubEnv('OTPFLOW_API_KEY', 'otpf_test');
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(answer), { status: 200 }));
  app = (await import('../src/app.js')).createApp();
  db = (await import('../src/database/index.js')).sequelize;
  await (await import('./helpers.js')).clearDatabase();
  await db.query('UPDATE otp_settings SET use_test_code = false');
});
afterAll(async () => {
  await db.query('UPDATE otp_settings SET use_test_code = true');
  await db.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('each SMS keeps its real cost, and a recharge is seen at the next SMS', async () => {
  const login = async (phone: string, body: object) => {
    answer = body;
    await request(app).post('/api/owners/otp').send({ phone }).expect(200);
  };
  await login('9811111111', { success: true }); // no price: the usual one
  await login('9822222222', { success: true, cost: 0.6, balance: 10 });
  await login('9833333333', { success: true }); // no price: the one before
  await login('9844444444', { success: true, cost: 0.6, balance: 1009.4 });

  const sends = await db.query('SELECT cost::float8 AS cost FROM otp_sends ORDER BY id', { type: QueryTypes.SELECT });
  expect(sends).toEqual([{ cost: 0.7 }, { cost: 0.6 }, { cost: 0.6 }, { cost: 0.6 }]);
  const found = await db.query('SELECT kind, amount::float8 AS amount, is_automatic FROM expenses', {
    type: QueryTypes.SELECT,
  });
  expect(found).toEqual([{ kind: 'recharge', amount: 1000, is_automatic: true }]);
});
