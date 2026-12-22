import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken, isQrTokenValid } from '../src/modules/counter/qr-token.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { CountAdjustment } from '../src/modules/visits/count-adjustment.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
let owner: Awaited<ReturnType<typeof ownerClient>>;
let shop: Shop;
let url: string;

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  await owner.post('/api/shops').send(shopInput).expect(201);
  shop = (await Shop.findOne())!;
  url = `/api/shops/${shop.id}/dashboard`;
});
afterAll(() => sequelize.close());

async function customer(phone: string, name: string, values: Partial<Membership> = {}, at = shop) {
  const record = await Customer.create({ phone, name });
  await Membership.create({ shopId: at.id, customerId: record.id, ...values });
  return record;
}

async function otherShop() {
  const client = await ownerClient(app, '9822222222');
  await client.post('/api/shops').send({ ...shopInput, name: 'Tea' }).expect(201);
  const record = (await Shop.findOne({ where: { name: 'Tea' } }))!;
  return { client, record };
}

describe('today', () => {
  test('counts from midnight in India, for this shop only', async () => {
    // Midnight in India is 18:30 UTC on the day before.
    const india = new Date(Date.now() + 5.5 * 3_600_000);
    india.setUTCHours(0, 0, 0, 0);
    const midnight = india.getTime() - 5.5 * 3_600_000;
    const before = new Date(midnight - 1000);
    const after = new Date(midnight);

    const a = await customer('9000000001', 'A', { joinedAt: before });
    await customer('9000000002', 'B', { joinedAt: after });
    const ids = { shopId: shop.id, customerId: a.id };
    await Visit.bulkCreate([
      { ...ids, createdAt: before },
      { ...ids, createdAt: after },
      { ...ids, createdAt: new Date() },
    ]);
    await Redemption.bulkCreate([
      { ...ids, createdAt: after }, // not given yet
      { ...ids, status: 'given', givenMode: 'scan', givenAt: before, createdAt: before },
      { ...ids, status: 'given', givenMode: 'tap', givenAt: after, createdAt: before },
    ]);
    const other = await otherShop();
    await Visit.create({ shopId: other.record.id, customerId: a.id });

    const res = await owner.get(`${url}/today`).expect(200);
    expect(res.body.today).toEqual({ visits: 2, newCustomers: 1, redemptions: 1 });
  });
});

describe('numbers for any time', () => {
  const DAY = 24 * 3_600_000;
  const INDIA = 5.5 * 3_600_000;
  /** A moment in India time: days ago, at an hour (0 to 23). */
  const at = (daysAgo: number, hour: number) => {
    const india = new Date(Date.now() + INDIA);
    india.setUTCHours(hour, 0, 0, 0);
    return new Date(india.getTime() - daysAgo * DAY - INDIA);
  };
  const indiaDate = (daysAgo: number) => new Date(Date.now() + INDIA - daysAgo * DAY).toISOString().slice(0, 10);
  const stats = async (query = '') => (await owner.get(`${url}/stats${query}`).expect(200)).body.stats;

  test('one day, the day before it, and visits per hour', async () => {
    const old = await customer('9000000001', 'Old', { joinedAt: at(40, 10) });
    const fresh = await customer('9000000002', 'New', { joinedAt: at(1, 9) });
    const visit = (c: { id: string }, createdAt: Date) => ({ shopId: shop.id, customerId: c.id, createdAt });
    await Visit.bulkCreate([
      visit(old, at(1, 18)),
      visit(old, at(1, 18)),
      visit(fresh, at(1, 9)),
      visit(old, at(2, 12)),
      visit(old, at(0, 0)), // today
    ]);
    await Redemption.create({ shopId: shop.id, customerId: old.id, status: 'given', givenMode: 'tap', givenAt: at(1, 19), createdAt: at(1, 19) });
    const other = await otherShop();
    await Visit.create({ shopId: other.record.id, customerId: old.id, createdAt: at(1, 18) });

    const yesterday = await stats(`?date=${indiaDate(1)}`);
    expect(yesterday).toMatchObject({ from: indiaDate(1), to: indiaDate(1), days: 1, perDay: [] });
    expect(yesterday.current).toEqual({ visits: 3, newCustomers: 1, redemptions: 1, cameBack: 1 });
    expect(yesterday.previous).toEqual({ visits: 1, newCustomers: 0, redemptions: 0, cameBack: 1 });
    expect(yesterday.hours).toHaveLength(24);
    expect(yesterday.hours.filter((h: { visits: number }) => h.visits > 0)).toEqual([
      { hour: 9, visits: 1 },
      { hour: 18, visits: 2 },
    ]);

    // Nothing given: today.
    expect((await stats()).current.visits).toBe(1);
    expect((await stats()).from).toBe(indiaDate(0));
  });

  test('the last 7 days, day by day, against the 7 before', async () => {
    const c = await customer('9000000001', 'A', { joinedAt: at(20, 10) });
    await Visit.bulkCreate(
      [0, 0, 3, 6, 7, 13, 14].map((daysAgo) => ({ shopId: shop.id, customerId: c.id, createdAt: at(daysAgo, 11) })),
    );
    const week = await stats('?last=7');
    expect(week).toMatchObject({ from: indiaDate(6), to: indiaDate(0), days: 7 });
    expect(week.current.visits).toBe(4);
    expect(week.previous.visits).toBe(2);
    expect(week.perDay.map((d: { visits: number }) => d.visits)).toEqual([1, 0, 0, 1, 0, 0, 2]);
    expect((await stats('?last=14')).current.visits).toBe(6);
    expect((await stats('?last=30')).perDay).toHaveLength(30);
  });

  test('refuses a day in the future, a wrong date or length, and other shops', async () => {
    await owner.get(`${url}/stats?date=${indiaDate(-1)}`).expect(400);
    await owner.get(`${url}/stats?date=2026-13-40`).expect(400);
    await owner.get(`${url}/stats?last=15`).expect(400);
    const other = await otherShop();
    await other.client.get(`${url}/stats`).expect(404);
  });
});

describe('customer list', () => {
  const names = async (query: string) =>
    (await owner.get(`${url}/customers?${query}`).expect(200)).body.customers.map(
      (c: { name: string }) => c.name,
    );

  test('search by name or phone, last visit first', async () => {
    await customer('9000000001', 'Rahul Das', { lastVisitAt: new Date(Date.now() - 5000) });
    await customer('9000000002', 'Priya', { lastVisitAt: new Date() });
    await customer('9111111111', 'রাহুল');
    expect(await names('')).toEqual(['Priya', 'Rahul Das', 'রাহুল']);
    expect(await names('search=rahul')).toEqual(['Rahul Das']);
    expect(await names('search=91111')).toEqual(['রাহুল']);
    expect(await names(`search=${encodeURIComponent('রাহু')}`)).toEqual(['রাহুল']);
    expect(await names('search=%25')).toEqual([]); // % is not a wildcard
    expect(await names(`search=${encodeURIComponent("' OR 1=1 --")}`)).toEqual([]);
  });

  test('pages of 20 without gaps or repeats', async () => {
    for (let i = 0; i < 45; i++) await customer(`90000000${10 + i}`, `C${i}`);
    const pages = [await names('page=1'), await names('page=2'), await names('page=3')];
    expect(pages.map((p) => p.length)).toEqual([20, 20, 5]);
    expect(new Set(pages.flat()).size).toBe(45);
    expect((await owner.get(`${url}/customers?page=2`)).body.total).toBe(45);
    await owner.get(`${url}/customers?page=0`).expect(400);
  });

  test('filters and sorts', async () => {
    const days = (n: number) => new Date(Date.now() - n * 86_400_000);
    const need = shop.visitsRequired;
    await customer('9000000001', 'bina', { currentCount: need, totalVisits: 9, lastVisitAt: days(3) });
    await customer('9000000002', 'Asha', { currentCount: need - 1, totalVisits: 30, lastVisitAt: days(2) });
    await customer('9000000003', 'Chitra', { currentCount: 1, totalVisits: 1, lastVisitAt: days(16) });

    expect(await names('filter=ready')).toEqual(['bina']);
    expect(await names('filter=one_away')).toEqual(['Asha']);
    expect(await names('filter=inactive')).toEqual(['Chitra']);
    expect(await names('filter=ready&search=asha')).toEqual([]);
    expect(await names('')).toEqual(['Asha', 'bina', 'Chitra']);
    expect(await names('sort=visits')).toEqual(['Asha', 'bina', 'Chitra']);
    expect(await names('sort=name')).toEqual(['Asha', 'bina', 'Chitra']);
    await customer('9000000004', 'Aaa', { totalVisits: 50, lastVisitAt: days(40) });
    expect(await names('sort=visits')).toEqual(['Aaa', 'Asha', 'bina', 'Chitra']);
    expect(await names('sort=recent')).toEqual(['Asha', 'bina', 'Chitra', 'Aaa']);
    await owner.get(`${url}/customers?filter=x`).expect(400);
    await owner.get(`${url}/customers?sort=x`).expect(400);
  });
});

describe('manual count change', () => {
  const adjust = (id: string, delta: number, reason = 'Forgot to scan') =>
    owner.post(`${url}/customers/${id}/adjust`).send({ delta, reason });

  test('changes the card by one and saves who, how much and why', async () => {
    const c = await customer('9000000001', 'A', { currentCount: 2, totalVisits: 2 });
    expect((await adjust(c.id, 1).expect(200)).body.count).toBe(3);
    expect((await adjust(c.id, -1, 'Mistake').expect(200)).body.count).toBe(2);
    expect((await Membership.findOne())!).toMatchObject({ currentCount: 2, totalVisits: 2 });
    const saved = await CountAdjustment.findAll({ order: [['createdAt', 'ASC']] });
    expect(saved).toMatchObject([
      { delta: 1, reason: 'Forgot to scan', ownerId: shop.ownerId, customerId: c.id },
      { delta: -1, reason: 'Mistake' },
    ]);
  });

  test('stays between 0 and full, also when tapped many times', async () => {
    const c = await customer('9000000001', 'A', { currentCount: 1 });
    const down = await Promise.all([1, 2, 3].map(() => adjust(c.id, -1)));
    expect(down.map((r) => r.status).sort()).toEqual([200, 400, 400]);
    await Membership.update({ currentCount: 5 }, { where: {} });
    expect((await adjust(c.id, 1).expect(400)).body.error.code).toBe('CARD_FULL');
    expect(await CountAdjustment.count()).toBe(1);
  });

  test('needs a reason and a step of exactly one', async () => {
    const c = await customer('9000000001', 'A');
    await adjust(c.id, 1, ' ').expect(400);
    await adjust(c.id, 5).expect(400);
    await adjust(c.id, 0).expect(400);
  });
});

describe('export', () => {
  // The CSV download is off for now (dashboard.routes.ts). Turn this test on with it.
  test.skip('CSV: UTF-8 for Excel, Indian time, no formulas', async () => {
    await customer('9000000001', '=HYPERLINK("http://evil")', {
      currentCount: 3,
      totalVisits: 8,
      totalRedeemed: 1,
      lastVisitAt: new Date('2026-12-14T20:00:00Z'),
      joinedAt: new Date('2026-12-01T00:00:00Z'),
    });
    const res = await owner.get(`${url}/customers.csv`).expect(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename=customers.csv');
    expect(res.headers['content-type']).toMatch(/^text\/csv; charset=utf-8/);
    expect(res.text.charCodeAt(0)).toBe(0xfeff);
    expect(res.text.split('\r\n')[1]).toBe(
      `"'=HYPERLINK(""http://evil"")","9000000001","3","8","1","2026-12-15 01:30","2026-12-01 05:30"`,
    );
  });

  test('vCard: one contact each, special characters cannot add fields', async () => {
    await customer('9000000001', 'Das, Rahul;\nTEL:123');
    await customer('9000000002', 'প্রিয়া');
    const res = await owner.get(`${url}/customers.vcf`).buffer(true).expect(200);
    const lines = String(res.text ?? res.body).split('\r\n');
    expect(lines.filter((l) => l === 'BEGIN:VCARD')).toHaveLength(2);
    expect(lines.filter((l) => l.startsWith('TEL')).sort()).toEqual([
      'TEL;TYPE=CELL:+919000000001',
      'TEL;TYPE=CELL:+919000000002',
    ]);
    expect(lines).toContain(String.raw`FN:Das\, Rahul\; TEL:123`);
    expect(lines).toContain('FN:প্রিয়া');
  });
});

test('offer history shows sent, opened and visits; automatic alerts are added up', async () => {
  const c = await customer('9000000001', 'A');
  const make = (title: string, isAutomatic: boolean, sentCount: number, openedCount: number) =>
    Notification.create({
      shopId: shop.id,
      title,
      body: 'b',
      audience: isAutomatic ? 'member' : 'all',
      isAutomatic,
      status: 'sent',
      sentCount,
      openedCount,
    });
  const offer = await make('Offer', false, 10, 4);
  const alert = await make('Alert', true, 1, 1);
  await make('Alert 2', true, 1, 0);
  const visit = { shopId: shop.id, customerId: c.id };
  await Visit.bulkCreate([
    { ...visit, notificationId: offer.id },
    { ...visit, notificationId: offer.id },
    { ...visit, notificationId: alert.id },
    visit,
  ]);
  const res = await owner.get(`/api/shops/${shop.id}/notifications`).expect(200);
  expect(res.body.offers).toMatchObject([{ title: 'Offer', sent: 10, opened: 4, visits: 2 }]);
  expect(res.body.automatic).toEqual({ sent: 2, opened: 1, visits: 1 });
});

test('a new QR secret stops all old QRs at once', async () => {
  const { token } = createQrToken(shop);
  const res = await owner.post(`/api/shops/${shop.id}/new-qr-secret`).expect(200);
  expect(res.body).toEqual({ ok: true });
  await shop.reload();
  expect(isQrTokenValid(shop, token)).toBe(false);
  await request(app).post('/api/visits/scan').send({ shopId: shop.id, token }).expect(400);
  expect(isQrTokenValid(shop, createQrToken(shop).token)).toBe(true);
});

test('another owner or a visitor gets nothing from this shop', async () => {
  const c = await customer('9000000001', 'A', { currentCount: 1 });
  const { client: other } = await otherShop();
  const gets = [
    `${url}/today`,
    `${url}/customers`,
    `${url}/customers.csv`,
    `${url}/customers.vcf`,
    `/api/shops/${shop.id}/notifications`,
  ];
  for (const path of gets) {
    await other.get(path).expect(404);
    await request(app).get(path).expect(401);
  }
  const body = { delta: 1, reason: 'x' };
  await other.post(`${url}/customers/${c.id}/adjust`).send(body).expect(404);
  await other.post(`/api/shops/${shop.id}/new-qr-secret`).expect(404);
  // Own shop in the URL, but someone else's customer
  const own = (await Shop.findOne({ where: { name: 'Tea' } }))!;
  await other.post(`/api/shops/${own.id}/dashboard/customers/${c.id}/adjust`).send(body).expect(404);
  expect((await Membership.findOne())!.currentCount).toBe(1);
});
