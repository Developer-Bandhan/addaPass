import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { noteWalletBalance } from '../src/modules/finance/wallet.service';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';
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

async function createShop(phone: string, name: string): Promise<string> {
  const owner = await ownerClient(app, phone);
  const { body } = await owner.post('/api/shops').send({ ...shopInput, name }).expect(201);
  return body.shop.id;
}

const pay = (shopId: string, amount: number, method: string, at: string, status = 'paid') =>
  sequelize.query(
    `INSERT INTO payments (shop_id, months, price, amount, method, status, paid_at)
     VALUES (:shopId, 1, :amount, :amount, :method, :status, :at)`,
    { replacements: { shopId, amount, method, at, status } },
  );

const sms = (shopId: string | null, purpose: string, phone: string, at: string, cost = 0.7, isSms = true) =>
  sequelize.query(
    `INSERT INTO otp_sends (phone, purpose, shop_id, is_sms, cost, created_at)
     VALUES (:phone, :purpose, :shopId, :isSms, :cost, :at)`,
    { replacements: { shopId, purpose, phone, at, cost, isSms } },
  );

const report = async (query: string) => (await admin.get(`/api/admin/profit?${query}`).expect(200)).body;
const costs = async () => (await admin.get('/api/admin/profit/costs').expect(200)).body;

describe('profit report', () => {
  test('per day, month, year and shop, with days in India', async () => {
    const momo = await createShop('9811111111', 'Momo');
    const tea = await createShop('9833333333', 'Tea');
    await pay(momo, 1000, 'online', '2026-11-10T12:00:00+05:30');
    // Still 10 November in London, already the 11th in India.
    await pay(tea, 99, 'cash', '2026-11-11T00:30:00+05:30');
    await pay(tea, 500, 'cash', '2026-10-31T23:59:00+05:30');
    await pay(tea, 700, 'cash', '2026-11-11T10:00:00+05:30', 'cancelled');
    await sms(momo, 'customer', '9822222222', '2026-11-10T13:00:00+05:30', 0.6);
    await sms(null, 'owner', '9833333333', '2026-11-11T09:00:00+05:30'); // the owner of Tea
    await sms(null, 'owner', '9844444444', '2026-11-11T09:00:00+05:30'); // has no shop
    await sms(tea, 'customer', '9822222222', '2026-11-11T09:00:00+05:30', 0, false); // test code
    const other = { kind: 'other', amount: 1500.5, spentOn: '2026-11-30', note: 'Server' };
    await admin.post('/api/admin/profit/expenses').send(other).expect(201);
    await admin.post('/api/admin/profit/expenses').send({ ...other, kind: 'recharge', amount: 100 }).expect(201);

    const month = await report('period=month&date=2026-11-20');
    expect(month.total).toEqual({
      received: 1099, payments: 2, sms: 3, smsCost: 2, gatewayFee: 23.6, other: 1500.5, profit: -427.1,
    });
    expect(month.rows.map((r: { start: string; profit: number }) => [r.start, r.profit])).toEqual([
      ['2026-11-30', -1500.5],
      ['2026-11-11', 97.6],
      ['2026-11-10', 975.8],
    ]);
    expect(month.shops).toMatchObject([
      { shopId: momo, shopName: 'Momo', received: 1000, sms: 1, smsCost: 0.6, gatewayFee: 23.6, profit: 975.8 },
      { shopId: tea, received: 99, payments: 1, sms: 1, smsCost: 0.7, gatewayFee: 0, profit: 98.3 },
      { shopId: null, without: 'owner', sms: 1, profit: -0.7 },
    ]);

    const day = await report('period=day&date=2026-11-11');
    expect(day.total).toMatchObject({ received: 99, sms: 2, other: 0, profit: 97.6 });
    expect(day.rows).toEqual([]);

    const year = await report('period=year&date=2026-01-01');
    expect(year.rows.map((r: { start: string; received: number }) => [r.start, r.received])).toEqual([
      ['2026-11-01', 1099],
      ['2026-10-01', 500],
    ]);
    expect((await report('period=all&date=2026-01-01')).total.received).toBe(1599);

    // One shop: no other shop and no general costs.
    const one = await report(`period=month&date=2026-11-01&shopId=${tea}`);
    expect(one.total).toMatchObject({ received: 99, sms: 1, other: 0, profit: 98.3 });
    expect(one.shops).toHaveLength(1);

    const empty = await report('period=day&date=2025-01-01');
    expect(empty).toMatchObject({ total: { received: 0, sms: 0, profit: 0 }, shops: [] });
    await admin.get('/api/admin/profit?period=day&date=2026-02-31').expect(400);
  });

  test('only for the admin', async () => {
    await request(app).get('/api/admin/profit?period=all&date=2026-01-01').expect(404);
    await request(app).post('/api/admin/profit/expenses').send({}).expect(404);
  });
});

describe('costs and the SMS wallet', () => {
  test('a recharge is found by itself, once, and small rises are not one', async () => {
    const start = Date.now();
    const at = (n: number) => new Date(start + n * 60_000); // each answer is asked later than the last
    await noteWalletBalance(5, 0, at(0));
    expect((await costs()).expenses).toEqual([]); // nobody knows when the first money came

    await noteWalletBalance(4.3, 0.7, at(1));
    await noteWalletBalance(103.6, 0.7, at(2));
    await noteWalletBalance(104.3, 0, at(3)); // a refunded SMS
    await noteWalletBalance(null, 0.7, at(4));
    // Asked before the recharge, answered after it: must not make it count again.
    await noteWalletBalance(4.3, 0.7, new Date(start - 60_000));
    await noteWalletBalance(103.6, 0.7, at(5));

    const { expenses, recharged, wallet } = await costs();
    expect(expenses).toMatchObject([{ kind: 'recharge', amount: 100, isAutomatic: true }]);
    expect(recharged).toBe(100);
    expect(wallet).toBeNull(); // no SMS company in tests
  });

  test('added by hand, wrong input, and deleted', async () => {
    const input = { kind: 'recharge', amount: 100, spentOn: '2026-12-19', note: '' };
    await admin.post('/api/admin/profit/expenses').send({ ...input, amount: 0 }).expect(400);
    await admin.post('/api/admin/profit/expenses').send({ ...input, spentOn: 'x' }).expect(400);
    await admin.post('/api/admin/profit/expenses').send(input).expect(201);
    const { expenses } = await costs();
    expect(expenses).toMatchObject([{ spentOn: '2026-12-19', amount: 100, note: null, isAutomatic: false }]);
    await admin.delete(`/api/admin/profit/expenses/${expenses[0].id}`).expect(200);
    await admin.delete(`/api/admin/profit/expenses/${expenses[0].id}`).expect(404);
    expect((await costs()).recharged).toBe(0);
  });
});
