import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { CustomerDevice } from '../src/modules/customers/customer-device.model';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { OwnerSession } from '../src/modules/owners/owner-session.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';
const DAY = 24 * 60 * 60 * 1000;
const DEFAULTS = {
  otpWrongTries: 3,
  smsPerPhoneDay: 10,
  smsPerDay: 300,
  ownerLoginDays: 30,
  customerLoginDays: 365,
  ownerLockMinutes: 5,
  offerInboxDays: 30,
};

let admin: ReturnType<typeof request.agent>;

beforeEach(async () => {
  await clearDatabase();
  const { gateKey } = await setupAdmin(PASSWORD);
  admin = request.agent(app);
  await admin.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await admin.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
});
afterAll(() => sequelize.close());

const change = (values: Partial<typeof DEFAULTS>) =>
  admin.put('/api/admin/settings').send({ ...DEFAULTS, ...values });

/** A member of the shop, logged in. */
async function customerAt(shopId: string, phone: string) {
  const record = await Customer.create({ phone, name: 'C' });
  await Membership.create({ shopId, customerId: record.id });
  const cookie = `vc_customer=${await createDevice(record.id, null)}`;
  return { id: record.id, get: (path: string) => request(app).get(path).set('Cookie', cookie) };
}

describe('admin settings', () => {
  test('shows the rules with their ranges, saves them and notes the change', async () => {
    const { body } = await admin.get('/api/admin/settings').expect(200);
    expect(body.settings).toEqual(DEFAULTS);
    expect(body.ranges.otpWrongTries).toEqual([1, 5]);

    const saved = await change({ otpWrongTries: 2, offerInboxDays: 14 }).expect(200);
    expect(saved.body.settings).toMatchObject({ otpWrongTries: 2, offerInboxDays: 14 });
    const { body: activity } = await admin.get('/api/admin/activity').expect(200);
    expect(JSON.stringify(activity)).toContain('wrong codes allowed 3 → 2');
  });

  test.each([
    { otpWrongTries: 0 },
    { otpWrongTries: 6 },
    { smsPerDay: 0 },
    { customerLoginDays: 3 },
    { ownerLockMinutes: 1.5 },
    { offerInboxDays: '30' },
  ])('refuses %j', async (values) => {
    await admin.put('/api/admin/settings').send({ ...DEFAULTS, ...values }).expect(400);
  });

  test('only the admin', async () => {
    const owner = await ownerClient(app, '9811111111');
    await owner.get('/api/admin/settings').expect(404);
    await owner.put('/api/admin/settings').send(DEFAULTS).expect(404);
    await request(app).get('/api/admin/server').expect(404);
  });
});

describe('the rules work at once', () => {
  test('wrong codes allowed', async () => {
    await ownerClient(app, '9811111111');
    await change({ otpWrongTries: 1 }).expect(200);
    const login = (code: string) => request(app).post('/api/owners/login').send({ phone: '9811111111', code });
    await login('0000').expect(400);
    await login('1234').expect(429);
  });

  test('owner login days: using the app moves the end, also closer', async () => {
    const owner = await ownerClient(app, '9811111111');
    await change({ ownerLoginDays: 10 }).expect(200);
    const res = await owner.get('/api/owners/me').expect(200);
    expect(res.headers['set-cookie']![0]).toMatch(/Max-Age=864000/);
    const session = (await OwnerSession.findOne())!;
    expect(Math.abs(session.expiresAt.getTime() - (Date.now() + 10 * DAY))).toBeLessThan(60_000);
  });

  test('customer login days: a phone not used that long is logged out', async () => {
    const owner = await ownerClient(app, '9811111111');
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    const customer = await customerAt(body.shop.id, '9822222222');
    await customer.get('/api/cards').expect(200);

    await change({ customerLoginDays: 30 }).expect(200);
    await CustomerDevice.update({ lastSeenAt: new Date(Date.now() - 31 * DAY) }, { where: {} });
    await customer.get('/api/cards').expect(401);
    expect(await CustomerDevice.count()).toBe(0);
  });

  test('days an offer stays on the cards', async () => {
    const owner = await ownerClient(app, '9811111111');
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    const customer = await customerAt(body.shop.id, '9822222222');
    const offer = await Notification.create({ shopId: body.shop.id, audience: 'all', title: 'Hi', body: 'Offer' });
    await sequelize.query(
      `INSERT INTO notification_recipients VALUES ('${offer.id}', '${customer.id}')`,
    );
    await Notification.update({ createdAt: new Date(Date.now() - 10 * DAY) }, { where: {} });
    expect((await customer.get('/api/notifications/offers').expect(200)).body.offers).toHaveLength(1);
    await change({ offerInboxDays: 7 }).expect(200);
    expect((await customer.get('/api/notifications/offers').expect(200)).body.offers).toHaveLength(0);
  });
});

describe('wall posters', () => {
  test('a hidden design is not offered, keeps the shop texts, and one always stays', async () => {
    const owner = await ownerClient(app, '9811111111');
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    expect(body.shop.posterDesigns).toEqual(['classic', 'bold', 'bite', 'stripe', 'royal']);
    const url = `/api/shops/${body.shop.id}`;
    const poster = { design: 'bold', texts: { boldTop: 'Hi' }, photoUrl: null, photoX: 50, photoSize: 100 };
    await owner.patch(url).send({ poster }).expect(200);

    const show = (design: string, isVisible: unknown) =>
      admin.put(`/api/admin/settings/posters/${design}`).send({ isVisible });
    const hidden = await show('bold', false).expect(200);
    expect(hidden.body.posters[1]).toEqual({ design: 'bold', isVisible: false, shops: 1 });

    const { shop } = (await owner.get(url).expect(200)).body;
    expect(shop.posterDesigns).toEqual(['classic', 'bite', 'stripe', 'royal']);
    expect(shop.poster).toMatchObject({ design: 'bold', texts: { boldTop: 'Hi' } });
    expect((await owner.patch(url).send({ poster }).expect(409)).body.error.code).toBe('POSTER_HIDDEN');
    await owner.patch(url).send({ name: 'New name' }).expect(200);

    // All others at the same moment: one must stay.
    const rest = await Promise.all(['classic', 'bite', 'stripe', 'royal'].map((d) => show(d, false)));
    expect(rest.map((r) => r.status).sort()).toEqual([200, 200, 200, 409]);
    await show('bold', true).expect(200);
    await owner.patch(url).send({ poster }).expect(200);

    await show('other', false).expect(400);
    await show('bold', 'no').expect(400);
    await owner.put('/api/admin/settings/posters/bold').send({ isVisible: false }).expect(404);
  });
});

describe('SMS numbers and server', () => {
  test('codes per shop: owner logins, customers joining, and logins without a shop', async () => {
    const owner = await ownerClient(app, '9811111111');
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    await request(app).post('/api/owners/otp').send({ phone: '9811111111' }).expect(200);
    await request(app).post('/api/customers/otp').send({ phone: '9822222222', shopId: body.shop.id }).expect(200);
    await request(app).post('/api/customers/otp').send({ phone: '9833333333', shopId: body.shop.id }).expect(200);
    await request(app).post('/api/customers/otp').send({ phone: '9844444444' }).expect(200);
    // A shop id that does not exist is only left out.
    await request(app)
      .post('/api/customers/otp')
      .send({ phone: '9855555555', shopId: '00000000-0000-4000-8000-000000000000' })
      .expect(200);
    await request(app).post('/api/customers/otp').send({ phone: '9866666666', shopId: 'x' }).expect(400);
    // Yesterday's code counts for the 30 days only.
    await sequelize.query(
      "UPDATE otp_sends SET created_at = now() - interval '2 days' WHERE phone = '9833333333'",
    );

    // Tests use the test code, so these are not real SMS.
    expect((await admin.get('/api/admin/otp/sms').expect(200)).body).toMatchObject({ today: 0, month: 0, rows: [] });
    const { body: numbers } = await admin.get('/api/admin/otp/sms?kind=test').expect(200);
    expect(numbers).toMatchObject({ today: 4, month: 5, limitPerDay: 300 });
    const shop = (await Shop.findOne())!;
    expect(numbers.rows).toEqual([
      { shopId: shop.id, shopName: 'Momo Corner', without: null, todayOwner: 1, todayCustomer: 1, monthOwner: 1, monthCustomer: 2 },
      { shopId: null, shopName: null, without: 'customer', todayCustomer: 2, todayOwner: 0, monthCustomer: 2, monthOwner: 0 },
    ]);
  });

  test('server info', async () => {
    const { body } = await admin.get('/api/admin/server').expect(200);
    expect(body.databaseBytes).toBeGreaterThan(0);
    expect(body.uploads).toEqual({ bytes: expect.any(Number), files: expect.any(Number) });
  });
});
