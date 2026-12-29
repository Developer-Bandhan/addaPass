import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin, AdminSession } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { Customer } from '../src/modules/customers/customer.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { Owner } from '../src/modules/owners/owner.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { CountAdjustment } from '../src/modules/visits/count-adjustment.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';
const DAY = 24 * 60 * 60 * 1000;
let gateKey: string;

beforeEach(async () => {
  await clearDatabase();
  ({ gateKey } = await setupAdmin(PASSWORD));
});
afterAll(() => sequelize.close());

const gateUrl = (key = gateKey) => `/api/admin/gate/${key}`;

/** A device that opened the secret link. */
async function knownDevice() {
  const client = request.agent(app);
  await client.get(gateUrl()).expect(302).expect('Location', '/admin');
  return client;
}

async function code(stepsAgo = 0) {
  return totpCode((await Admin.findOne())!.totpSecret, currentStep() - stepsAgo);
}

async function adminClient() {
  const client = await knownDevice();
  await client.post('/api/admin/login').send({ password: PASSWORD, code: await code() }).expect(200);
  return client;
}

test('traffic reports count views and distinct browsers by page and share source', async () => {
  const report = '/api/admin/analytics';
  await request(app).get(report).expect(404);
  await (await knownDevice()).get(report).expect(401);
  const admin = await adminClient();
  const empty = await admin.get(report).expect(200);
  expect(empty.body).toEqual({ total: { views: 0, visitors: 0 }, pages: [], sources: [] });

  const browserId = 'a'.repeat(32);
  const record = (page: string, source: string, id = browserId) =>
    request(app).post('/api/analytics/view').send({ page, source, browserId: id });
  await record('/c/offer/private-id', 'share').expect(400);
  await record('/', 'unrecognised').expect(400);
  await record('/', 'share').set('Sec-Fetch-Site', 'cross-site').expect(403);

  await record('/loyalty-card-for-cafes', 'share', 'c'.repeat(32)).expect(204);
  await sequelize.query("DELETE FROM page_analytics WHERE page = '/loyalty-card-for-cafes'");

  await Promise.all([
    record('/', 'share').expect(204),
    record('/', 'share').expect(204),
    record('/owner/login', 'share').expect(204),
    record('/c/offer/[id]', 'untagged', 'b'.repeat(32)).expect(204),
  ]);
  await sequelize.query(`
    INSERT INTO page_analytics (day, page, source, browser_id)
    VALUES ((now() AT TIME ZONE 'Asia/Kolkata')::date - 8, '/', 'share', :browserId)
  `, { replacements: { browserId } });

  const today = await admin.get(`${report}?period=today`).expect(200);
  expect(today.body.total).toEqual({ views: 4, visitors: 2 });
  expect(today.body.pages).toEqual([
    { name: '/', views: 2, visitors: 1 },
    { name: '/c/offer/[id]', views: 1, visitors: 1 },
    { name: '/owner/login', views: 1, visitors: 1 },
  ]);
  expect(today.body.sources).toEqual([
    { name: 'share', views: 3, visitors: 1 },
    { name: 'untagged', views: 1, visitors: 1 },
  ]);
  const lastWeek = await admin.get(report).expect(200);
  expect(lastWeek.body.total).toEqual(today.body.total);
  const shared = await admin.get(`${report}?period=all&source=share`).expect(200);
  expect(shared.body.total).toEqual({ views: 4, visitors: 1 });
  expect(shared.body.pages).toEqual([
    { name: '/', views: 3, visitors: 1 },
    { name: '/owner/login', views: 1, visitors: 1 },
  ]);
});

test('codes are the same as in authenticator apps', () => {
  // Example from RFC 6238, with the key "12345678901234567890"
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  expect(totpCode(secret, currentStep(59_000))).toBe('287082');
  expect(totpCode(secret, currentStep(1_111_111_109_000))).toBe('081804');
});

describe('the secret link', () => {
  test('without it every address looks like it does not exist', async () => {
    const missing = await request(app).get('/api/does-not-exist').expect(404);
    const owner = await ownerClient(app, '9811111111');
    for (const client of [request(app), owner]) {
      for (const path of ['gate', 'me', 'overview', 'shops', 'activity', 'nothing']) {
        const res = await client.get(`/api/admin/${path}`).expect(404);
        expect(res.body).toEqual(missing.body);
      }
      await client.post('/api/admin/login').send({ password: PASSWORD, code: null }).expect(404);
    }
    const wrong = await request(app).get(gateUrl('wrong')).expect(404);
    expect(wrong.body).toEqual(missing.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  test('opens the gate but logs nobody in', async () => {
    const client = await knownDevice();
    await client.get('/api/admin/gate').expect(204);
    await client.get('/api/admin/shops').expect(401);
  });

  test('a changed cookie is refused, and guessing is limited', async () => {
    const res = await request(app).get(gateUrl());
    const cookie = res.headers['set-cookie']![0]!.split(';')[0]!;
    await request(app).get('/api/admin/gate').set('Cookie', cookie).expect(204);
    const parts = cookie.split('.');
    parts[2] = String(Number(parts[2]) + 1);
    await request(app).get('/api/admin/gate').set('Cookie', parts.join('.')).expect(404);

    for (let i = 0; i < 19; i++) await request(app).get(gateUrl('wrong')).expect(404);
    await request(app).get(gateUrl()).expect(429);
  });

  test('a new setup stops the old link, login and device', async () => {
    const client = await adminClient();
    await client.get('/api/admin/me').expect(200);
    await setupAdmin(PASSWORD);
    await client.get('/api/admin/me').expect(404);
    await request(app).get(gateUrl()).expect(404);
    expect(await AdminSession.count()).toBe(0);
    expect(await Admin.count()).toBe(1);
  });
});

describe('login', () => {
  const login = (client: Awaited<ReturnType<typeof knownDevice>>, body: object) =>
    client.post('/api/admin/login').send(body);

  test('shows the authenticator key only until it was used once', async () => {
    const client = await knownDevice();
    const first = await login(client, { password: PASSWORD, code: null }).expect(200);
    const { totpSecret, passwordHash } = (await Admin.findOne())!;
    expect(first.body.setup.secret).toBe(totpSecret);
    expect(passwordHash).not.toContain(PASSWORD);

    await login(client, { password: PASSWORD, code: await code() }).expect(200);
    await client.get('/api/admin/me').expect(200);
    const again = await login(client, { password: PASSWORD, code: null }).expect(200);
    expect(again.body).toEqual({ status: 'code_needed', setup: null });
  });

  test('needs both the password and the code', async () => {
    const client = await knownDevice();
    const wrong = await login(client, { password: 'wrong', code: null }).expect(400);
    expect(wrong.body.error.code).toBe('WRONG_PASSWORD');
    await login(client, { password: 'wrong', code: await code() }).expect(400);
    await login(client, { password: PASSWORD, code: await code(10) }).expect(400);
    await client.get('/api/admin/me').expect(401);
  });

  test('a code works only once, also at the same moment', async () => {
    const client = await knownDevice();
    const body = { password: PASSWORD, code: await code() };
    const results = await Promise.all([1, 2, 3].map(() => login(client, body)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 400, 400]);
    await login(client, body).expect(400);
  });

  test('stops after 5 wrong tries, also with the right password', async () => {
    const client = await knownDevice();
    for (let i = 0; i < 3; i++) await login(client, { password: PASSWORD, code: null }).expect(200);
    for (let i = 0; i < 5; i++) {
      await login(client, { password: PASSWORD, code: await code(10) }).expect(400);
      if (i < 4) await login(client, { password: PASSWORD, code: null }).expect(200);
    }
    await login(client, { password: PASSWORD, code: await code() }).expect(429);
    // Checking a password is slow on purpose, and this test does it 12 times.
  }, 30_000);

  test('log out and an old session', async () => {
    const client = await adminClient();
    await AdminSession.update({ expiresAt: new Date(Date.now() - 1000) }, { where: {} });
    await client.get('/api/admin/me').expect(401);
    await AdminSession.update({ expiresAt: new Date(Date.now() + DAY) }, { where: {} });
    await client.get('/api/admin/me').expect(200);
    await client.post('/api/admin/logout').expect(200);
    expect(await AdminSession.count()).toBe(0);
    await client.get('/api/admin/me').expect(401);
  });
});

describe('data', () => {
  let momo: Shop;
  let tea: Shop;
  let rahul: Customer;

  async function shop(name: string, phone: string) {
    const owner = await Owner.create({ phone, name: `${name} owner` });
    return Shop.create({ ownerId: owner.id, name, rewardText: 'Free', qrSecret: 'top-secret' });
  }

  beforeEach(async () => {
    momo = await shop('Momo', '9811111111');
    tea = await shop('Tea 100%', '9822222222');
    rahul = await Customer.create({ phone: '9000000001', name: 'Rahul' });
    const priya = await Customer.create({ phone: '9000000002', name: 'Priya' });
    const old = new Date(Date.now() - 10 * DAY);
    const now = new Date();
    await Membership.bulkCreate([
      { shopId: momo.id, customerId: rahul.id, currentCount: 5, totalVisits: 2, joinedAt: old },
      { shopId: momo.id, customerId: priya.id, joinedAt: old },
      { shopId: tea.id, customerId: rahul.id, currentCount: 1, totalVisits: 1, joinedAt: old },
    ]);
    await Visit.bulkCreate([
      { shopId: momo.id, customerId: rahul.id, createdAt: now },
      { shopId: momo.id, customerId: rahul.id, createdAt: old },
      { shopId: tea.id, customerId: rahul.id, createdAt: old },
    ]);
    await Redemption.bulkCreate([
      { shopId: momo.id, customerId: rahul.id, status: 'given', givenMode: 'scan', givenAt: now },
      { shopId: momo.id, customerId: rahul.id, status: 'expired', createdAt: old },
      { shopId: momo.id, customerId: rahul.id },
    ]);
    await CountAdjustment.create({
      shopId: momo.id,
      customerId: rahul.id,
      ownerId: momo.ownerId,
      delta: -1,
      reason: 'Mistake',
    });
    await Notification.bulkCreate([
      { shopId: momo.id, title: 'Offer', body: 'b', audience: 'all', sentCount: 7 },
      { shopId: momo.id, title: 'Auto', body: 'b', audience: 'member', customerId: rahul.id, isAutomatic: true },
    ]);
  });

  test('overview', async () => {
    const admin = await adminClient();
    const { body, headers } = await admin.get('/api/admin/overview').expect(200);
    expect(headers['cache-control']).toBe('no-store');
    expect(body.overview).toEqual({
      shops: { total: 2, today: 2 },
      customers: { total: 2, today: 2 },
      visits: { total: 3, today: 1 },
      given: { total: 2, today: 1 },
    });
    expect(body.days).toHaveLength(30);
    expect(body.days[29].visits).toBe(1);
    expect(body.days[19].visits).toBe(2);
  });

  test('shops: numbers, search, filters, and never the QR secret', async () => {
    const admin = await adminClient();
    const list = (query: string) => admin.get(`/api/admin/shops?${query}`).expect(200);
    const names = async (query: string) =>
      (await list(query)).body.shops.map((s: { name: string }) => s.name);

    const all = await list('sort=members');
    expect(all.body.total).toBe(2);
    expect(all.body.shops[0]).toMatchObject({
      name: 'Momo',
      ownerName: 'Momo owner',
      ownerPhone: '9811111111',
      members: 2,
      visits: 2,
      given: 2,
    });
    expect(await names('filter=quiet')).toEqual(['Tea 100%']);
    expect(await names('filter=active')).toEqual(['Momo']);
    expect(await names('search=98222')).toEqual(['Tea 100%']);
    expect(await names('search=%25')).toEqual(['Tea 100%']);
    expect(await names('page=2')).toEqual([]);
    await admin.get('/api/admin/shops?sort=drop').expect(400);

    const one = await admin.get(`/api/admin/shops/${momo.id}`).expect(200);
    expect(one.body.shop).toMatchObject({
      members: 2,
      ready: 1,
      waiting: 1,
      given: 2,
      offers: 1,
      countChanges: 1,
      counterPhones: 0,
    });
    expect(one.body.days[29].visits).toBe(1);
    expect(JSON.stringify([all.body, one.body])).not.toContain('top-secret');
    await admin.get('/api/admin/shops/00000000-0000-4000-8000-000000000000').expect(404);
    await admin.get('/api/admin/shops/x').expect(400);
  });

  test('customers of one shop and of all shops', async () => {
    const admin = await adminClient();
    const ofShop = await admin.get(`/api/admin/shops/${tea.id}/customers`).expect(200);
    expect(ofShop.body).toMatchObject({ total: 1, customers: [{ name: 'Rahul', count: 1 }] });

    const all = await admin.get('/api/admin/customers?search=rah').expect(200);
    expect(all.body.customers).toMatchObject([{ name: 'Rahul', shops: 2, visits: 3, given: 2 }]);

    // Priya has a ticket in Momo, but the shop has not given the item. Rahul got his in Momo, not in Tea.
    const priya = (await Customer.findOne({ where: { name: 'Priya' } }))!;
    await Redemption.create({ shopId: momo.id, customerId: priya.id });
    const got = async (path: string) =>
      (await admin.get(`/api/admin/${path}customers?filter=free_item`).expect(200)).body.customers.map(
        (c: { name: string }) => c.name,
      );
    expect(await got('')).toEqual(['Rahul']);
    expect(await got(`shops/${momo.id}/`)).toEqual(['Rahul']);
    expect(await got(`shops/${tea.id}/`)).toEqual([]);

    const one = await admin.get(`/api/admin/customers/${rahul.id}`).expect(200);
    expect(one.body.customer).toMatchObject({ phone: '9000000001', hasNotifications: false });
    expect(one.body.cards).toHaveLength(2);
    await admin.get('/api/admin/customers/00000000-0000-4000-8000-000000000000').expect(404);
  });

  test('activity: everything, one shop, one customer, one kind, pages', async () => {
    const admin = await adminClient();
    const get = async (query: string) =>
      (await admin.get(`/api/admin/activity?${query}`).expect(200)).body;

    // 3 visits, 3 joins, 3 free items, 1 count change, 1 offer, 2 shops. No automatic alerts.
    const all = await get('');
    expect(all).toMatchObject({ hasMore: false });
    expect(all.items).toHaveLength(13);
    const times = all.items.map((i: { at: string }) => i.at);
    expect(times).toEqual([...times].sort().reverse());

    expect((await get(`shopId=${tea.id}`)).items).toHaveLength(3);
    expect((await get(`customerId=${rahul.id}`)).items).toHaveLength(9);
    expect((await get('type=offer')).items).toMatchObject([{ text: 'Offer', amount: 7 }]);
    expect((await get('type=count_change')).items).toMatchObject([
      { text: 'Mistake', amount: -1, customerName: 'Rahul', shopName: 'Momo' },
    ]);
    const waiting = (await get('type=free_item')).items.filter((i: { isWaiting: boolean }) => i.isWaiting);
    expect(waiting).toHaveLength(1);

    await Visit.bulkCreate(
      Array.from({ length: 30 }, () => ({ shopId: tea.id, customerId: rahul.id })),
    );
    const first = await get('type=visit');
    const second = await get('type=visit&page=2');
    expect(first.hasMore).toBe(true);
    expect(second.hasMore).toBe(false);
    const ids = [...first.items, ...second.items].map((i: { id: string }) => i.id);
    expect(new Set(ids).size).toBe(33);
  });
});
