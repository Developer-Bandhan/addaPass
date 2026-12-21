import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { CustomerDevice } from '../src/modules/customers/customer-device.model';
import { Customer } from '../src/modules/customers/customer.model';
import { Owner } from '../src/modules/owners/owner.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { PendingVisit } from '../src/modules/visits/pending-visit.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase } from './helpers';

const app = createApp();
const MINUTE = 60_000;
const phone = '9000000001';
let shop: Shop;

beforeEach(async () => {
  await clearDatabase();
  shop = await makeShop('9811111111', 'Momo');
});
afterAll(() => sequelize.close());

async function makeShop(ownerPhone: string, name: string) {
  const owner = await Owner.create({ phone: ownerPhone, name: 'O' });
  return Shop.create({ ownerId: owner.id, name, rewardText: '1 Momo', qrSecret: `s-${name}` });
}

type Client = ReturnType<typeof request.agent>;
const browser = () => request.agent(app);

const scan = (client: Client, at = shop, age = 0) =>
  client
    .post('/api/visits/scan')
    .send({ shopId: at.id, token: createQrToken(at, Date.now() - age).token });

const join = (client: Client, extra: object = {}) =>
  client
    .post('/api/customers/join')
    .send({ shopId: shop.id, source: 'scan', name: 'Rahul', phone, code: '1234', ...extra });

const login = (client: Client, number = phone) =>
  client.post('/api/customers/login').send({ phone: number, code: '1234' });

async function newMember() {
  const client = browser();
  await scan(client).expect(200);
  await join(client).expect(201);
  return client;
}

/** Pretends the last visit was this long ago. */
const ageLastVisit = (minutes: number) =>
  Membership.update({ lastVisitAt: new Date(Date.now() - minutes * MINUTE) }, { where: {} });

const setCount = (currentCount: number) => Membership.update({ currentCount }, { where: {} });
const membership = () => Membership.findOne({ rejectOnEmpty: true });

describe('new customer', () => {
  test('scan, join without OTP, first visit is counted', async () => {
    const client = browser();
    const scanned = await scan(client).expect(200);
    expect(scanned.body).toMatchObject({ status: 'join_needed', customerName: null });
    expect(scanned.text).not.toContain(shop.qrSecret);
    expect(await Visit.count()).toBe(0);

    const joined = await join(client).expect(201);
    expect(joined.body).toMatchObject({
      status: 'counted',
      card: { count: 1, totalVisits: 1, isRewardReady: false, shop: { visitsRequired: 5 } },
    });
    const cards = await client.get('/api/cards').expect(200);
    expect(cards.body).toMatchObject({ customer: { name: 'Rahul' }, cards: [{ count: 1 }] });
    expect(await Visit.count()).toBe(1);
  });

  test.each([
    [{ phone: '12345' }, 'phone'],
    [{ name: ' ' }, 'name'],
  ])('rejects wrong details %j', async (extra, field) => {
    const client = browser();
    await scan(client);
    const res = await join(client, extra).expect(400);
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
    expect(await Customer.count()).toBe(0);
  });

  test('joining without a scan creates nothing', async () => {
    const res = await join(browser()).expect(400);
    expect(res.body.error.code).toBe('SCAN_EXPIRED');
    expect([await Customer.count(), await CustomerDevice.count()]).toEqual([0, 0]);
  });

  test('a scan can be used for 10 minutes, also after the page reloads', async () => {
    const client = browser();
    await scan(client).expect(200);
    const reloaded = await scan(client, shop, 5 * MINUTE).expect(200);
    expect(reloaded.body.status).toBe('join_needed');

    await PendingVisit.update({ expiresAt: new Date(Date.now() - 1) }, { where: {} });
    await scan(client, shop, 5 * MINUTE).expect(400);
    expect((await join(client).expect(400)).body.error.code).toBe('SCAN_EXPIRED');
  });

  test('one scan cannot be used by two people', async () => {
    const client = browser();
    const cookie = (await scan(client)).headers['set-cookie']![0]!.split(';')[0]!;
    const joinWith = (number: string) =>
      request(app)
        .post('/api/customers/join')
        .set('Cookie', cookie)
        .send({ shopId: shop.id, source: 'scan', name: 'A', phone: number, code: '1234' });
    const results = await Promise.all(['9000000001', '9000000002'].map(joinWith));
    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect([await Customer.count(), await Visit.count()]).toEqual([1, 1]);
  });

  test("a scan at one shop does not count at another shop", async () => {
    const other = await makeShop('9822222222', 'Tea');
    const client = browser();
    await scan(client).expect(200);
    await join(client, { shopId: other.id }).expect(400);
  });
});

describe('returning visit', () => {
  test('a second scan inside the gap is not counted', async () => {
    const client = await newMember();
    const res = await scan(client).expect(200);
    expect(res.body).toMatchObject({ status: 'already_counted', card: { count: 1 } });
    // The time left is not sent: people would wait in the shop for another visit.
    expect(res.body.visitGapMinutes).toBe(30);
    expect(res.body).not.toHaveProperty('nextVisitAt');
    expect(await Visit.count()).toBe(1);
  });

  test("the shop's own gap decides: 29 minutes no, 31 minutes yes", async () => {
    const client = await newMember();
    await ageLastVisit(29);
    expect((await scan(client)).body.status).toBe('already_counted');
    await ageLastVisit(31);
    expect((await scan(client)).body).toMatchObject({ status: 'counted', card: { count: 2 } });

    await shop.update({ visitGapMinutes: 180 });
    await ageLastVisit(31);
    expect((await scan(client)).body.status).toBe('already_counted');
  });

  test('many scans at the same moment count once', async () => {
    const client = await newMember();
    await ageLastVisit(60);
    const results = await Promise.all(Array.from({ length: 15 }, () => scan(client)));
    expect(results.filter((r) => r.body.status === 'counted')).toHaveLength(1);
    expect(await membership()).toMatchObject({ currentCount: 2, totalVisits: 2 });
    expect(await Visit.count()).toBe(2);
  });

  test('old and tampered QRs fail', async () => {
    const client = await newMember();
    await ageLastVisit(60);
    const res = await scan(client, shop, 61_000).expect(400);
    expect(res.body.error).toMatchObject({
      code: 'QR_EXPIRED',
      message: 'This QR is expired. Please scan the QR on the counter.',
    });
    await client.post('/api/visits/scan').send({ shopId: shop.id, token: '1.x' }).expect(400);
    expect(await Visit.count()).toBe(1);
  });

  test('the last visit fills the card; more visits keep it full', async () => {
    const client = await newMember();
    await setCount(4);
    await ageLastVisit(60);
    expect((await scan(client)).body.card).toMatchObject({ count: 5, isRewardReady: true });
    await ageLastVisit(60);
    expect((await scan(client)).body.card).toMatchObject({ count: 5, totalVisits: 3 });
    expect((await membership()).currentCount).toBe(5);
  });

  test('a lower visits setting makes the card ready without losing counts', async () => {
    const client = await newMember();
    await setCount(4);
    await shop.update({ visitsRequired: 3 });
    await ageLastVisit(60);
    expect((await scan(client)).body.card).toMatchObject({ count: 3, isRewardReady: true });
    expect((await membership()).currentCount).toBe(4);
  });
});

describe('joining needs OTP', () => {
  test('a wrong or missing OTP makes no account and counts nothing', async () => {
    const client = browser();
    await scan(client).expect(200);
    expect((await join(client, { code: '0000' }).expect(400)).body.error.code).toBe('WRONG_OTP');
    expect((await join(client, { code: undefined }).expect(400)).body.error.code).toBe('VALIDATION_ERROR');
    expect([await Customer.count(), await Visit.count()]).toEqual([0, 0]);
    await client.get('/api/cards').expect(401);
  });

  test('a session made before OTP was needed ends at the first OTP join of that number', async () => {
    const old = await newMember();
    await CustomerDevice.update({ isVerified: false }, { where: {} });
    await ageLastVisit(60);

    const client = browser();
    await scan(client).expect(200);
    await join(client).expect(201);
    await old.get('/api/cards').expect(401);
    await client.get('/api/cards').expect(200);
    expect(await CustomerDevice.count()).toBe(1);
  });
});

describe('existing number on a new browser', () => {
  test('joins with OTP, keeps the old name and count and adds this visit', async () => {
    await newMember();
    await setCount(3);
    await ageLastVisit(60);

    const client = browser();
    await scan(client).expect(200);
    const res = await join(client, { name: 'Someone else' }).expect(201);
    expect(res.body).toMatchObject({ status: 'counted', card: { count: 4 } });
    expect((await Customer.findOne({ rejectOnEmpty: true })).name).toBe('Rahul');
    expect([await Customer.count(), await CustomerDevice.count()]).toEqual([1, 2]);
  });

  test('can also log in with OTP first, then join in one tap', async () => {
    await newMember();
    await setCount(3);
    await ageLastVisit(60);

    const client = browser();
    await scan(client).expect(200);
    await client.get('/api/cards').expect(401);

    await client
      .post('/api/customers/login')
      .send({ phone, code: '0000' })
      .expect(400);
    await login(client).expect(200);
    const joined = await client
      .post('/api/cards')
      .send({ shopId: shop.id, source: 'scan' })
      .expect(200);
    expect(joined.body).toMatchObject({ status: 'counted', card: { count: 4 } });
    expect(await Customer.count()).toBe(1);
    expect(await CustomerDevice.count()).toBe(2);
  });

  test('two people registering the same number at once: one account', async () => {
    const clients = [browser(), browser(), browser()];
    for (const client of clients) await scan(client);
    const results = await Promise.all(clients.map((client) => join(client)));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201]);
    // One account, and the visit gap lets only one of the three scans count.
    expect([await Customer.count(), await Visit.count()]).toEqual([1, 1]);
  });

  test('login with an unknown number does not create an account', async () => {
    const res = await login(browser(), '9000000099').expect(404);
    expect(res.body.error.code).toBe('NOT_REGISTERED');
    expect(await Customer.count()).toBe(0);
  });

  test('logout ends the session on this device only', async () => {
    const first = await newMember();
    const second = browser();
    await login(second).expect(200);
    await second.post('/api/customers/logout').expect(200);
    await second.get('/api/cards').expect(401);
    await first.get('/api/cards').expect(200);
  });
});

describe('another shop and the wall poster', () => {
  test('a logged-in customer joins another shop with one tap', async () => {
    const client = await newMember();
    const other = await makeShop('9822222222', 'Tea');
    const scanned = await scan(client, other).expect(200);
    expect(scanned.body).toMatchObject({ status: 'join_needed', customerName: 'Rahul' });
    const tap = () => client.post('/api/cards').send({ shopId: other.id, source: 'scan' });
    expect((await tap().expect(200)).body).toMatchObject({ status: 'counted', card: { count: 1 } });
    await tap().expect(400); // the scan is used up
    expect((await client.get('/api/cards')).body.cards).toHaveLength(2);
  });

  test('the poster never adds a visit', async () => {
    const client = browser();
    const before = await client.get(`/api/cards/${shop.id}`).expect(200);
    expect(before.body).toMatchObject({ shop: { name: 'Momo' }, card: null, customerName: null });
    expect(before.text).not.toContain(shop.qrSecret);

    // Even when a good scan is waiting in this browser
    await scan(client);
    const joined = await join(client, { source: 'poster' }).expect(201);
    expect(joined.body).toMatchObject({ status: 'joined', card: { count: 0, lastVisitAt: null } });
    await client.post('/api/cards').send({ shopId: shop.id, source: 'poster' }).expect(200);
    expect((await client.get(`/api/cards/${shop.id}`)).body.card.count).toBe(0);
    expect(await Visit.count()).toBe(0);

    // The first real visit counts straight away
    expect((await scan(client)).body).toMatchObject({ status: 'counted', card: { count: 1 } });
  });

  test('an unknown shop gives 404', async () => {
    await request(app).get('/api/cards/99999999-9999-4999-8999-999999999999').expect(404);
    await request(app).get('/api/cards/junk').expect(400);
  });
});
