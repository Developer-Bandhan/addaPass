import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { VisitRequest } from '../src/modules/visit-requests/visit-request.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const MINUTE = 60_000;
const location = { latitude: 22.5726, longitude: 88.3639 };
const atShop = { ...location, accuracy: 20 };
/** About `metres` north of the shop. */
const away = (metres: number, accuracy = 20) => ({
  latitude: location.latitude + metres / 111_195,
  longitude: location.longitude,
  accuracy,
});

let owner: Awaited<ReturnType<typeof ownerClient>>;
let shop: Shop;
let url: string;

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  const { id } = (await owner.post('/api/shops').send(shopInput)).body.shop;
  url = `/api/shops/${id}`;
  await owner.patch(url).send({ visitMode: 'approve', location }).expect(200);
  shop = await Shop.findByPk(id, { rejectOnEmpty: true });
});
afterAll(() => sequelize.close());

async function member(phone: string, currentCount = 0) {
  const customer = await Customer.create({ phone, name: 'Rahul' });
  await Membership.create({ shopId: shop.id, customerId: customer.id, currentCount });
  const cookie = `vc_customer=${await createDevice(customer.id, null)}`;
  const post = (path: string, body: object) =>
    request(app).post(path).set('Cookie', cookie).send(body);
  return {
    id: customer.id,
    post,
    get: (path: string) => request(app).get(path).set('Cookie', cookie),
    ask: (position: object = atShop) =>
      post('/api/visit-requests', { shopId: shop.id, position }),
    redeem: (token?: string) => post('/api/redemptions', { shopId: shop.id, token }),
  };
}

const waiting = async () => (await owner.get(`${url}/visit-requests`).expect(200)).body.requests;
const answer = (id: string, what: 'accept' | 'reject', by = owner) =>
  by.post(`${url}/visit-requests/${id}/${what}`);
const card = () => Membership.findOne({ rejectOnEmpty: true });

describe('the setting', () => {
  test('a new shop uses the counter QR, and the printed QR needs a location', async () => {
    const other = await ownerClient(app, '9822222222');
    const made = (await other.post('/api/shops').send(shopInput)).body.shop;
    expect(made).toMatchObject({ visitMode: 'counter', location: null });
    const res = await other.patch(`/api/shops/${made.id}`).send({ visitMode: 'approve' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NO_SHOP_LOCATION');
    await other.patch(`/api/shops/${made.id}`).send({ visitMode: 'x' }).expect(400);
    await other
      .patch(`/api/shops/${made.id}`)
      .send({ location: { latitude: 91, longitude: 0 } })
      .expect(400);
  });

  test('the location stays when the owner changes the way, and customers never get it', async () => {
    await owner.patch(url).send({ visitMode: 'counter' }).expect(200);
    const back = await owner.patch(url).send({ visitMode: 'approve' }).expect(200);
    expect(back.body.shop).toMatchObject({ visitMode: 'approve', location });
    const res = await request(app).get(`/api/cards/${shop.id}`).expect(200);
    expect(res.body.shop.visitMode).toBe('approve');
    expect(res.text).not.toContain('latitude');
  });

  test('each way refuses the QR of the other way', async () => {
    const client = await member('9000000001');
    const scan = { shopId: shop.id, token: createQrToken(shop).token };
    const old = await client.post('/api/visits/scan', scan).expect(409);
    expect(old.body.error.code).toBe('USE_PRINTED_QR');

    await owner.patch(url).send({ visitMode: 'counter' }).expect(200);
    expect((await client.ask().expect(409)).body.error.code).toBe('USE_COUNTER_QR');
    await client.post('/api/visits/scan', scan).expect(200);
    expect(await Visit.count()).toBe(1);
  });

  test('a counter screen shows the QR that never changes', async () => {
    await owner.post(`${url}/counter-devices`).send({ name: 'Phone' }).expect(201);
    expect((await owner.get('/api/counter/qr').expect(200)).body.path).toBe(`/s/${shop.id}`);
  });

  test('the smallest bill rests while the printed QR is on, and comes back after it', async () => {
    await owner.patch(url).send({ minBill: 500 }).expect(200);
    await owner.post(`${url}/counter-devices`).send({ name: 'Phone' }).expect(201);
    const counter = async () => (await owner.get('/api/counter/qr').expect(200)).body;
    const publicShop = async () => (await request(app).get(`/api/cards/${shop.id}`).expect(200)).body.shop;

    expect(await counter()).toMatchObject({ path: `/s/${shop.id}`, minBill: null });
    expect((await publicShop()).minBill).toBeNull();
    await owner.post('/api/counter/bill-qr').expect(409);
    const client = await member('9000000001', 5);
    await client.redeem().expect(200);

    await owner.patch(url).send({ visitMode: 'counter' }).expect(200);
    expect(await counter()).toMatchObject({ path: null, minBill: 500 });
    expect((await publicShop()).minBill).toBe(500);
  });
});

describe('location', () => {
  test.each([
    ['at the shop', atShop, 200, undefined],
    ['18 m away, a phone that is 10 m wrong', away(18, 10), 200, undefined],
    ['22 m away, a phone that is 10 m wrong', away(22, 10), 403, 'NOT_AT_SHOP'],
    ['38 m away, inside a building', away(38, 30), 200, undefined],
    ['42 m away, inside a building', away(42, 30), 403, 'NOT_AT_SHOP'],
    ['50 m away, a weak signal', away(50, 80), 400, 'LOCATION_NOT_EXACT'],
    ['at home', away(3000), 403, 'NOT_AT_SHOP'],
    ['at home, says it may be wrong by 2 km', away(3000, 2000), 403, 'NOT_AT_SHOP'],
    ['only a rough area', away(1000, 2000), 400, 'LOCATION_NOT_EXACT'],
  ])('%s', async (_name, position, status, code) => {
    const client = await member('9000000001');
    const res = await client.ask(position);
    expect(res.status).toBe(status);
    expect(res.body.error?.code).toBe(code);
    expect(await VisitRequest.count()).toBe(status === 200 ? 1 : 0);
  });

  test('the owner writes the distance', async () => {
    const client = await member('9000000001');
    const set = (visitRadius: unknown) => owner.patch(url).send({ visitRadius });
    expect((await owner.get('/api/shops')).body.shops[0].visitRadius).toBe(10);
    expect((await set(7).expect(200)).body.shop.visitRadius).toBe(7);
    await client.ask(away(18, 10)).expect(403);
    await set(50).expect(200);
    await client.ask(away(62, 10)).expect(403);
    await client.ask(away(58, 10)).expect(200);
    for (const wrong of [0, 101, 7.5, '10', null]) await set(wrong).expect(400);
  });

  test('is needed', async () => {
    const client = await member('9000000001');
    await client.post('/api/visit-requests', { shopId: shop.id }).expect(400);
    await client.ask({ ...atShop, latitude: 'x' }).expect(400);
  });
});

describe('a visit', () => {
  test('counts only after the shop accepts it', async () => {
    const client = await member('9000000001');
    expect((await client.ask().expect(200)).body).toMatchObject({
      status: 'waiting',
      card: { count: 0 },
    });
    expect(await Visit.count()).toBe(0);
    expect((await client.get('/api/cards')).body.waitingShopIds).toEqual([shop.id]);

    const [first] = await waiting();
    expect(first).toMatchObject({ customerName: 'Rahul', customerPhone: '9000000001' });
    expect((await answer(first.id, 'accept').expect(200)).body.status).toBe('accepted');

    const latest = await client.get(`/api/visit-requests/${shop.id}`).expect(200);
    expect(latest.body).toMatchObject({ status: 'accepted', card: { count: 1, totalVisits: 1 } });
    expect((await client.get('/api/cards')).body.waitingShopIds).toEqual([]);
    expect(await waiting()).toEqual([]);
    expect((await client.ask().expect(200)).body.status).toBe('already_counted');
  });

  test('counts at the time of the scan', async () => {
    const client = await member('9000000001');
    await client.ask();
    const scannedAt = new Date(Date.now() - 45 * MINUTE);
    await VisitRequest.update({ createdAt: scannedAt }, { where: {} });
    await answer((await waiting())[0].id, 'accept').expect(200);
    expect((await card()).lastVisitAt).toEqual(scannedAt);
    expect(await Visit.findOne()).toMatchObject({ createdAt: scannedAt });
    // The gap also starts there, so a late answer costs the customer nothing.
    expect((await client.ask()).body.status).toBe('waiting');
  });

  test('that is rejected does not count, and the customer can ask again', async () => {
    const client = await member('9000000001');
    await client.ask();
    await answer((await waiting())[0].id, 'reject').expect(200);
    expect((await client.get(`/api/visit-requests/${shop.id}`)).body.status).toBe('rejected');
    expect(await card()).toMatchObject({ currentCount: 0, totalVisits: 0 });
    expect((await client.ask()).body.status).toBe('waiting');
  });

  test('many scans and answers at once give one visit', async () => {
    const client = await member('9000000001');
    const asked = await Promise.all(Array.from({ length: 8 }, () => client.ask()));
    expect(asked.map((r) => r.body.status)).toEqual(Array(8).fill('waiting'));
    const [only, ...rest] = await waiting();
    expect(rest).toEqual([]);
    const answers = await Promise.all(Array.from({ length: 8 }, () => answer(only.id, 'accept')));
    expect(answers.map((r) => r.status).sort()).toEqual([200, ...Array(7).fill(409)]);
    expect(await card()).toMatchObject({ currentCount: 1, totalVisits: 1 });
  });

  const DAY = 24 * 60 * MINUTE;
  const makeOld = (days: number) =>
    VisitRequest.update({ createdAt: new Date(Date.now() - days * DAY) }, { where: {} });

  test('waits without a time limit', async () => {
    const client = await member('9000000001');
    await client.ask();
    await makeOld(30);
    expect((await client.get(`/api/visit-requests/${shop.id}`)).body.status).toBe('waiting');
    expect((await client.get('/api/cards')).body.waitingShopIds).toEqual([shop.id]);
    expect((await answer((await waiting())[0].id, 'accept').expect(200)).body.status).toBe('accepted');
    expect(await card()).toMatchObject({ currentCount: 1, totalVisits: 1 });
  });

  test('that is old still counts after a newer visit', async () => {
    const client = await member('9000000001');
    await client.ask();
    await makeOld(3);
    await owner.patch(url).send({ visitMode: 'counter' });
    await client.post('/api/visits/scan', { shopId: shop.id, token: createQrToken(shop).token });
    const { lastVisitAt } = await card();
    expect((await answer((await waiting())[0].id, 'accept').expect(200)).body.status).toBe('accepted');
    expect(await card()).toMatchObject({ currentCount: 2, totalVisits: 2, lastVisitAt });
  });

  test('can still be accepted after the shop went back to the counter QR', async () => {
    const client = await member('9000000001');
    await client.ask();
    await owner.patch(url).send({ visitMode: 'counter' });
    await answer((await waiting())[0].id, 'accept').expect(200);
    expect((await card()).currentCount).toBe(1);
  });

  test('is not counted twice when the counter QR counted it already', async () => {
    const client = await member('9000000001');
    await client.ask();
    await owner.patch(url).send({ visitMode: 'counter' });
    await client.post('/api/visits/scan', { shopId: shop.id, token: createQrToken(shop).token });
    const res = await answer((await waiting())[0].id, 'accept').expect(200);
    expect(res.body.status).toBe('rejected');
    expect(await Visit.count()).toBe(1);
  });

  test('needs a login, a card, and is answered only by its own shop', async () => {
    const body = { shopId: shop.id, position: atShop };
    await request(app).post('/api/visit-requests').send(body).expect(401);
    const stranger = await Customer.create({ phone: '9000000009', name: 'S' });
    const cookie = `vc_customer=${await createDevice(stranger.id, null)}`;
    await request(app).post('/api/visit-requests').set('Cookie', cookie).send(body).expect(404);

    await (await member('9000000001')).ask();
    const [first] = await waiting();
    await request(app).get(`${url}/visit-requests`).expect(401);
    const other = await ownerClient(app, '9822222222');
    await other.get(`${url}/visit-requests`).expect(404);
    await answer(first.id, 'accept', other).expect(404);
    const own = (await other.post('/api/shops').send(shopInput)).body.shop.id;
    await other.post(`/api/shops/${own}/visit-requests/${first.id}/accept`).expect(404);
    expect((await card()).currentCount).toBe(0);
  });

  test('is paused when the plan has ended', async () => {
    const client = await member('9000000001');
    await client.ask();
    const [first] = await waiting();
    await shop.update({ planEndsAt: new Date(Date.now() - 365 * 24 * 60 * MINUTE) });
    expect((await client.ask().expect(200)).body.status).toBe('paused');
    await answer(first.id, 'accept').expect(403);
    await answer(first.id, 'reject').expect(200);
  });
});

describe('a free item', () => {
  const list = async () => (await owner.get(`${url}/redemptions`).expect(200)).body.redemptions;

  test('is redeemed without a QR, waits in the shop’s list and is given once', async () => {
    const client = await member('9000000001', 5);
    const { redemption } = (await client.redeem().expect(200)).body;
    expect(redemption.visitMode).toBe('approve');
    expect((await card()).currentCount).toBe(0);
    expect(await list()).toMatchObject([{ id: redemption.id, customerPhone: '9000000001' }]);
    // The customer's phone cannot confirm it.
    await shop.update({ redeemMode: 'tap' });
    const tap = await client.post(`/api/redemptions/${redemption.id}/give`, {}).expect(409);
    expect(tap.body.error.code).toBe('SHOP_CONFIRMS');

    const give = () => owner.post(`${url}/redemptions/${redemption.id}/give-from-list`);
    const results = await Promise.all([give(), give(), give()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(await Redemption.findOne()).toMatchObject({ status: 'given', givenMode: 'list' });
    expect(await list()).toEqual([]);
  });

  test('needs a full card, and the counter QR at other shops', async () => {
    const client = await member('9000000001', 4);
    await client.redeem().expect(409);
    await Membership.update({ currentCount: 5 }, { where: {} });
    await owner.patch(url).send({ visitMode: 'counter' });
    expect((await client.redeem().expect(400)).body.error.code).toBe('QR_EXPIRED');
  });

  test('is listed only for the shop itself', async () => {
    const client = await member('9000000001', 5);
    const { redemption } = (await client.redeem()).body;
    const other = await ownerClient(app, '9822222222');
    await other.get(`${url}/redemptions`).expect(404);
    await other.post(`${url}/redemptions/${redemption.id}/give-from-list`).expect(404);
  });
});
