import request from 'supertest';
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import type { Sequelize } from 'sequelize';

// The app with Razorpay switched on: the webhook address must take the body exactly as it came.
const WEBHOOK_SECRET = 'webhook-secret';
let app: Parameters<typeof request>[0];
let db: Sequelize;
let sign: (data: string | Buffer, secret: string) => string;

beforeAll(async () => {
  vi.resetModules();
  vi.stubEnv('PAYMENT_PROVIDER', 'razorpay');
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_abc');
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'key-secret');
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', WEBHOOK_SECRET);
  app = (await import('../src/app.js')).createApp();
  db = (await import('../src/database/index.js')).sequelize;
  sign = (await import('../src/modules/billing/razorpay.provider.js')).sign;
});
afterAll(async () => {
  await db.close();
  vi.unstubAllEnvs();
});

test('the webhook checks the signature over the raw body', async () => {
  // Spaces and key order that JSON.stringify would not keep: the signature must still match.
  const body = '{ "event":"payment.failed",  "payload": {} }';
  const post = (signature: string) =>
    request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', signature)
      .send(body);

  expect((await post(sign(body, WEBHOOK_SECRET)).expect(200)).body).toEqual({ result: 'ignored' });
  await post(sign(body, 'guess')).expect(400);
  await post(sign(`${body} `, WEBHOOK_SECRET)).expect(400);
});
