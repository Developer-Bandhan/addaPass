import request from 'supertest';
import type { Sequelize } from 'sequelize';
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';

// The whole app with OTP Flow set up. fetch is a fake: no real SMS is ever sent.
const PASSWORD = 'correct horse battery';
const sms: { number: string; otp: string }[] = [];
let app: Parameters<typeof request>[0];
let db: Sequelize;
let clear: () => Promise<void>;
let admin: ReturnType<typeof request.agent>;

beforeAll(async () => {
  vi.resetModules();
  vi.stubEnv('OTP_PROVIDER', 'otpflow');
  vi.stubEnv('OTPFLOW_API_KEY', 'otpf_test');
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/balance')) return new Response('{"balance":4.3}', { status: 200 });
    sms.push(JSON.parse(init.body as string));
    return new Response('{"success":true}', { status: 200 });
  });
  app = (await import('../src/app.js')).createApp();
  db = (await import('../src/database/index.js')).sequelize;
  clear = (await import('./helpers.js')).clearDatabase;
});
beforeEach(async () => {
  await clear();
  sms.length = 0;
  admin = await adminClient();
});
afterAll(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function adminClient() {
  const { setupAdmin } = await import('../src/modules/admin/admin-auth.service.js');
  const { Admin } = await import('../src/modules/admin/admin.model.js');
  const { currentStep, totpCode } = await import('../src/modules/admin/totp.js');
  const { gateKey } = await setupAdmin(PASSWORD);
  const client = request.agent(app);
  await client.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await client.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
  return client;
}

const sendOtp = (phone: string) => request(app).post('/api/owners/otp').send({ phone });
const login = (phone: string, code: string) =>
  request(app).post('/api/owners/login').send({ phone, code });
const useSms = () => admin.put('/api/admin/otp').send({ useTestCode: false }).expect(200);

test('it starts on the test code: no SMS, the fixed code works', async () => {
  const { body } = await admin.get('/api/admin/otp').expect(200);
  expect(body).toEqual({
    useTestCode: true,
    canSendSms: true,
    canUseTestCode: true,
    smsBalance: 4.3,
    smsPerDay: 300,
  });
  expect(JSON.stringify(body)).not.toContain('1234');
  await sendOtp('9811111111').expect(200);
  expect(sms).toEqual([]);
  await login('9811111111', '1234').expect(200);
});

test('with SMS on, the code from the SMS works and the fixed code does not', async () => {
  await useSms();
  await sendOtp('9811111111').expect(200);
  expect(sms).toEqual([expect.objectContaining({ number: '9811111111', otp: expect.stringMatching(/^\d{4}$/) })]);
  const code = sms[0]!.otp;
  await login('9811111111', code === '1234' ? '4321' : '1234').expect(400);
  const { body } = await login('9811111111', code).expect(200);
  expect(body.signupToken).toBeTruthy();
  await login('9811111111', code).expect(400);
});

test('switching back to the test code works at once, and is in the activity', async () => {
  await useSms();
  await admin.put('/api/admin/otp').send({ useTestCode: true }).expect(200);
  await sendOtp('9811111111').expect(200);
  expect(sms).toEqual([]);
  await login('9811111111', '1234').expect(200);
  const { body } = await admin.get('/api/admin/activity').expect(200);
  expect(JSON.stringify(body)).toContain('Login: turned the test code on');
});

test('only the admin can change it', async () => {
  await request(app).put('/api/admin/otp').send({ useTestCode: false }).expect(404);
  await admin.put('/api/admin/otp').send({ useTestCode: 'no' }).expect(400);
});

test("the whole app sends at most the admin's SMS a day", async () => {
  await useSms();
  const { body: current } = await admin.get('/api/admin/settings').expect(200);
  await admin.put('/api/admin/settings').send({ ...current.settings, smsPerDay: 3 }).expect(200);
  for (const phone of ['9811111111', '9822222222', '9833333333']) await sendOtp(phone).expect(200);
  const { body } = await sendOtp('9844444444').expect(503);
  expect(body.error.code).toBe('OTP_PAUSED');
  expect(sms).toHaveLength(3);

  // The admin sees them as real SMS, for new owners (no shop yet); a code that was not sent is not counted.
  const numbers = (await admin.get('/api/admin/otp/sms').expect(200)).body;
  expect(numbers).toMatchObject({ today: 3, month: 3, limitPerDay: 3 });
  expect(numbers.rows).toEqual([expect.objectContaining({ shopId: null, without: 'owner', todayOwner: 3, monthOwner: 3 })]);
  expect((await admin.get('/api/admin/otp/sms?kind=test').expect(200)).body.today).toBe(0);
});
