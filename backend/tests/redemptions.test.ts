import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Owner } from '../src/modules/owners/owner.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
let shop: Shop;

beforeEach(async () => {
  await clearDatabase();
  const owner = await Owner.create({ phone: '9811111111', name: 'O' });
  shop = await Shop.create({ ownerId: owner.id, name: 'Momo', rewardText: '1 Momo', qrSecret: 's' });
});
afterAll(() => sequelize.close());

async function member(phone: string, currentCount: number) {
  const customer = await Customer.create({ phone, name: 'Rahul' });
  await Membership.create({
    shopId: shop.id,
    customerId: customer.id,
    currentCount,
    totalVisits: currentCount,
    lastVisitAt: new Date(),
  });
  const cookie = `vc_customer=${await createDevice(customer.id, null)}`;
  return {
    get: (url: string) => request(app).get(url).set('Cookie', cookie),
    tap: (id: string) => request(app).post(`/api/redemptions/${id}/give`).set('Cookie', cookie),
    redeem: (age = 0, at = shop) =>
      request(app)
        .post('/api/redemptions')
        .set('Cookie', cookie)
        .send({ shopId: at.id, token: createQrToken(at, Date.now() - age).token }),
  };
}

const card = () => Membership.findOne({ rejectOnEmpty: true });

test('a full card gives a ticket and starts again from 0', async () => {
  const client = await member('9000000001', 5);
  const { redemption } = (await client.redeem().expect(200)).body;
  expect(redemption).toMatchObject({
    shopName: 'Momo',
    rewardText: '1 Momo',
    customerName: 'Rahul',
    status: 'active',
    givenAt: null,
    redeemMode: 'scan',
  });
  expect(await card()).toMatchObject({ currentCount: 0, totalRedeemed: 1, totalVisits: 5 });
  expect(await Visit.count()).toBe(0); // redeeming is not a visit
});

test('redeem needs a full card', async () => {
  const client = await member('9000000001', 4);
  expect((await client.redeem().expect(409)).body.error.code).toBe('CARD_NOT_FULL');
  expect(await card()).toMatchObject({ currentCount: 4, totalRedeemed: 0 });
});

test('redeem needs a fresh QR of this shop, a login and a membership', async () => {
  const client = await member('9000000001', 5);
  expect((await client.redeem(61_000).expect(400)).body.error.code).toBe('QR_EXPIRED');

  const body = { shopId: shop.id, token: createQrToken(shop).token };
  await request(app).post('/api/redemptions').send(body).expect(401);

  const owner = await Owner.create({ phone: '9822222222', name: 'O' });
  const other = await Shop.create({ ownerId: owner.id, name: 'T', rewardText: 'T', qrSecret: 't' });
  await client.redeem(0, other).expect(409);
  expect(await card()).toMatchObject({ currentCount: 5, totalRedeemed: 0 });
});

test('many redeems at once give one free item', async () => {
  const client = await member('9000000001', 5);
  const results = await Promise.all(Array.from({ length: 10 }, () => client.redeem()));
  expect(new Set(results.map((r) => r.body.redemption?.id)).size).toBe(1);
  expect(await Redemption.count()).toBe(1);
  expect((await card()).totalRedeemed).toBe(1);
});

test('a ticket stays until it is used, however long that takes', async () => {
  const client = await member('9000000001', 5);
  const { redemption } = (await client.redeem()).body;
  await Redemption.update({ createdAt: new Date(Date.now() - 30 * 86_400_000) }, { where: {} });
  expect((await client.get('/api/redemptions/active')).body.redemptions).toHaveLength(1);
  expect((await client.redeem().expect(200)).body.redemption.id).toBe(redemption.id);
  expect(await Redemption.count()).toBe(1);
});

test('an old expired ticket cannot be used', async () => {
  const client = await member('9000000001', 5);
  const { redemption } = (await client.redeem()).body;
  await shop.update({ redeemMode: 'tap' });
  await Redemption.update({ status: 'expired', expiresAt: new Date() }, { where: {} });
  expect((await client.get('/api/redemptions/active')).body.redemptions).toEqual([]);
  expect((await client.tap(redemption.id).expect(409)).body.error.code).toBe('TICKET_EXPIRED');
});

describe('tap mode', () => {
  test('the button works once, and only in this mode', async () => {
    const client = await member('9000000001', 5);
    const { redemption } = (await client.redeem()).body;
    expect((await client.tap(redemption.id).expect(409)).body.error.code).toBe('SCAN_NEEDED');
    expect((await Redemption.findOne({ rejectOnEmpty: true })).status).toBe('active');

    await shop.update({ redeemMode: 'tap' });
    const given = (await client.tap(redemption.id).expect(200)).body.redemption;
    expect(given).toMatchObject({ status: 'given', givenAt: expect.any(String) });
    expect(await Redemption.findOne()).toMatchObject({ givenMode: 'tap' });
    expect((await client.tap(redemption.id).expect(409)).body.error.code).toBe('ALREADY_GIVEN');
    expect((await client.get('/api/redemptions/active')).body.redemptions).toEqual([]);
    await client.redeem().expect(409);
  });

  test("someone else's ticket cannot be used up", async () => {
    await shop.update({ redeemMode: 'tap' });
    const { redemption } = (await (await member('9000000001', 5)).redeem()).body;
    await (await member('9000000002', 0)).tap(redemption.id).expect(404);
    expect((await Redemption.findOne({ rejectOnEmpty: true })).status).toBe('active');
  });
});

describe('scan mode', () => {
  async function setup() {
    const owner = await ownerClient(app, '9833333333');
    shop = await Shop.findByPk((await owner.post('/api/shops').send(shopInput)).body.shop.id, {
      rejectOnEmpty: true,
    });
    const { redemption } = (await (await member('9000000001', 5)).redeem()).body;
    return { owner, url: `/api/shops/${shop.id}/redemptions/${redemption.id}`, redemption };
  }

  test('the owner sees the ticket and gives the item once', async () => {
    const { owner, url } = await setup();
    expect((await owner.get(url).expect(200)).body.redemption).toMatchObject({
      customerName: 'Rahul',
      rewardText: '1 Plate Momo',
      status: 'active',
    });
    const results = await Promise.all(Array.from({ length: 5 }, () => owner.post(`${url}/give`)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409]);
    expect(await Redemption.findOne()).toMatchObject({ status: 'given', givenMode: 'scan' });
    expect((await owner.get(url)).body.redemption.status).toBe('given');
  });

  test('only the shop of the ticket can use it', async () => {
    const { url, redemption } = await setup();
    await request(app).get(url).expect(401);
    await request(app).post(`${url}/give`).expect(401);

    const other = await ownerClient(app, '9844444444');
    await other.get(url).expect(404);
    await other.post(`${url}/give`).expect(404);
    const own = (await other.post('/api/shops').send(shopInput)).body.shop.id;
    await other.post(`/api/shops/${own}/redemptions/${redemption.id}/give`).expect(404);
    expect((await Redemption.findOne({ rejectOnEmpty: true })).status).toBe('active');
  });

  test('the owner changes the mode, and only to a known one', async () => {
    const { owner } = await setup();
    const url = `/api/shops/${shop.id}`;
    const res = await owner.patch(url).send({ redeemMode: 'tap' }).expect(200);
    expect(res.body.shop).toMatchObject({ redeemMode: 'tap', name: 'Momo Corner' });
    await owner.patch(url).send({ redeemMode: 'other' }).expect(400);
  });
});

test("a customer cannot open someone else's redemption", async () => {
  const first = await member('9000000001', 5);
  const second = await member('9000000002', 0);
  const { redemption } = (await first.redeem()).body;
  await second.get(`/api/redemptions/${redemption.id}`).expect(404);
  expect((await second.get('/api/redemptions/active')).body.redemptions).toEqual([]);
});
