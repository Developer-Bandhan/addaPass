import request from 'supertest';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { BillQr } from '../src/modules/counter/bill-qr.model';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
type Client = ReturnType<typeof request.agent>;
let owner: Client;
let shopId: string;

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  shopId = (await owner.post('/api/shops').send(shopInput).expect(201)).body.shop.id;
  await owner.patch(`/api/shops/${shopId}`).send({ minBill: 500 }).expect(200);
  await owner.post(`/api/shops/${shopId}/counter-devices`).send({ name: 'Counter' }).expect(201);
});
afterAll(() => sequelize.close());

async function openQr() {
  const { body } = await owner.post('/api/counter/bill-qr').expect(201);
  return { id: body.id as string, token: new URL(body.path, 'http://x').searchParams.get('t')! };
}

function phone(number: string) {
  const client = request.agent(app);
  const phoneKey = `phone-key-of-${number}`;
  return {
    client,
    scan: (token: string) => client.post('/api/visits/scan').send({ shopId, token, phoneKey }),
    join: (code = '1234') =>
      client
        .post('/api/customers/join')
        .send({ shopId, source: 'scan', name: 'Rahul', phone: number, code }),
    redeem: (token: string) => client.post('/api/redemptions').send({ shopId, token, phoneKey }),
  };
}

async function member(number: string) {
  const customer = phone(number);
  await customer.scan((await openQr()).token).expect(200);
  await customer.join().expect(201);
  await Membership.update({ lastVisitAt: new Date(Date.now() - 86_400_000) }, { where: {} });
  return customer;
}

const isScanned = async (id: string) =>
  (await owner.get(`/api/counter/bill-qr/${id}`).expect(200)).body.isScanned;

test('the counter shows no QR by itself, and the changing QR does not count', async () => {
  const { body } = await owner.get('/api/counter/qr').expect(200);
  expect(body).toMatchObject({ path: null, minBill: 500 });
  const shop = (await Shop.findByPk(shopId))!;
  const customer = await member('9000000001');
  const { token } = createQrToken(shop);
  expect((await customer.scan(token).expect(400)).body.error.code).toBe('QR_EXPIRED');
  await customer.redeem(token).expect(400);
});

test('one QR gives one visit, only to the first phone', async () => {
  const [first, second] = [await member('9000000001'), await member('9000000002')];
  const before = await Visit.count();
  const { id, token } = await openQr();
  expect(await isScanned(id)).toBe(false);

  expect((await first.scan(token).expect(200)).body.status).toBe('counted');
  expect(await isScanned(id)).toBe(true);
  await second.scan(token).expect(400);

  // The same phone may open the page again, but gets no second visit, also without a gap.
  await Membership.update({ lastVisitAt: new Date(Date.now() - 86_400_000) }, { where: {} });
  expect((await first.scan(token).expect(200)).body.status).toBe('already_counted');
  expect(await Visit.count()).toBe(before + 1);
});

test('many phones at the same moment: one visit', async () => {
  const members = [];
  for (let i = 1; i <= 5; i++) members.push(await member(`900000000${i}`));
  const before = await Visit.count();
  const { token } = await openQr();
  const answers = await Promise.all(members.map((m) => m.scan(token)));
  expect(answers.filter((a) => a.status === 200)).toHaveLength(1);
  expect(await Visit.count()).toBe(before + 1);
});

test('a new customer keeps the QR while typing, and it cannot give a second person a visit', async () => {
  const { token } = await openQr();
  const fresh = phone('9000000001');
  expect((await fresh.scan(token).expect(200)).body.status).toBe('join_needed');
  await phone('9000000002').scan(token).expect(400);
  // The same phone, another browser: a second waiting visit from the same QR.
  const again = request.agent(app);
  await again
    .post('/api/visits/scan')
    .send({ shopId, token, phoneKey: 'phone-key-of-9000000001' })
    .expect(200);

  await BillQr.update({ expiresAt: new Date(Date.now() - 1000) }, { where: {} });
  expect((await fresh.join().expect(201)).body.status).toBe('counted');
  const late = await again
    .post('/api/customers/join')
    .send({ shopId, source: 'scan', name: 'B', phone: '9000000003', code: '1234' });
  expect(late.body.error.code).toBe('SCAN_EXPIRED');
  expect(await Visit.count()).toBe(1);
});

test('an old, closed or replaced QR does not work', async () => {
  const customer = await member('9000000001');
  const old = await openQr();
  await BillQr.update({ expiresAt: new Date(Date.now() - 1000) }, { where: { id: old.id } });
  await customer.scan(old.token).expect(400);

  const closed = await openQr();
  await owner.delete(`/api/counter/bill-qr/${closed.id}`).expect(200);
  await customer.scan(closed.token).expect(400);

  const replaced = await openQr();
  await owner.post(`/api/shops/${shopId}/new-qr-secret`).expect(200);
  await customer.scan(replaced.token).expect(400);
});

test('the scanned QR also gives the free item, only on that phone', async () => {
  const customer = await member('9000000001');
  const other = await member('9000000002');
  await Membership.update({ currentCount: 5 }, { where: {} });
  const { token } = await openQr();
  await customer.redeem(token).expect(400); // not scanned yet
  await customer.scan(token).expect(200);
  await other.redeem(token).expect(400);
  await customer.redeem(token).expect(200);
});

test('only the counter can open a QR, and only with a smallest bill', async () => {
  await request(app).post('/api/counter/bill-qr').expect(401);
  await owner.patch(`/api/shops/${shopId}`).send({ minBill: 0 }).expect(400);
  await owner.patch(`/api/shops/${shopId}`).send({ minBill: 99.5 }).expect(400);
  await owner.patch(`/api/shops/${shopId}`).send({ minBill: null }).expect(200);
  await owner.post('/api/counter/bill-qr').expect(409);
  expect((await owner.get('/api/counter/qr')).body.path).toContain(`/v/${shopId}?t=`);
});
