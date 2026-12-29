import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { BillingSettings, Payment, Plan } from '../src/modules/billing/billing.model';
import { CounterDevice } from '../src/modules/counter/counter-device.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const DAY = 86_400_000;
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format();
type Client = ReturnType<typeof request.agent>;
let owner: Client;
let shopId: string;
let small: Plan;
let big: Plan;

beforeEach(async () => {
  await clearDatabase();
  await BillingSettings.update({ trialDays: 7, trialBranches: 3, trialCounters: 3 }, { where: {} });
  await Plan.destroy({ where: {} });
  small = await Plan.create({ months: 1, price: 99 });
  big = await Plan.create({ months: 1, price: 249, branches: 3, counters: 3 });
  owner = await ownerClient(app, '9811111111');
  shopId = (await owner.post('/api/shops').send(shopInput).expect(201)).body.shop.id;
});
afterAll(() => sequelize.close());

const url = (path: string) => `/api/shops/${shopId}${path}`;
const setLimits = (maxBranches: number, maxCounters: number) =>
  Shop.update({ maxBranches, maxCounters }, { where: { id: shopId } });
const theShop = async () => (await Shop.findByPk(shopId))!;

async function addBranch(name: string): Promise<string> {
  const { body } = await owner.post(url('/branches')).send({ name, address: '' }).expect(201);
  return body.branches.at(-1).id;
}

/** The same owner on another phone. */
async function otherPhone(): Promise<Client> {
  const client = request.agent(app);
  await client.post('/api/owners/login').send({ phone: '9811111111', code: '1234' }).expect(200);
  return client;
}
const start = (client: Client, body: object = {}) =>
  client.post(url('/counter-devices')).send({ name: 'Phone', ...body });
const counters = async (): Promise<{ id: string; branchName: string }[]> =>
  (await owner.get(url('/counter-devices')).expect(200)).body.devices;

const tokenOn = async (client: Client) => {
  const { body } = await client.get('/api/counter/qr').expect(200);
  return new URL(body.path, 'http://x').searchParams.get('t')!;
};

async function join(token: string, phone: string) {
  const client = request.agent(app);
  const phoneKey = `phone-key-of-${phone}`;
  await client.post('/api/visits/scan').send({ shopId, token, phoneKey }).expect(200);
  await client
    .post('/api/customers/join')
    .send({ shopId, source: 'scan', name: 'Rahul', phone, code: '1234' })
    .expect(201);
  return { client, phoneKey };
}

async function buy(plan: Plan) {
  const { body } = await owner
    .post(url('/plan/payments'))
    .send({ planId: plan.id, code: null })
    .expect(201);
  await owner
    .post(url(`/plan/payments/${body.payment.id}/complete`))
    .send({ proof: 'success' })
    .expect(200);
  return body.payment.id as string;
}
const daysLeft = async () => ((await theShop()).planEndsAt.getTime() - Date.now()) / DAY;

async function adminClient() {
  const { gateKey } = await setupAdmin('correct horse battery');
  const client = request.agent(app);
  await client.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await client
    .post('/api/admin/login')
    .send({ password: 'correct horse battery', code })
    .expect(200);
  return client;
}

describe('branches', () => {
  test('add, rename, close and open again, within the limit', async () => {
    await owner.patch(url('/branches/main')).send({ isOpen: false }).expect(409); // the only one
    const first = await addBranch('Salt Lake');
    await addBranch('Park Street');
    const full = await owner.post(url('/branches')).send({ name: 'Third' }).expect(409);
    expect(full.body.error).toMatchObject({ code: 'BRANCH_LIMIT' });

    await owner.patch(url('/branches/main')).send({ name: 'Gariahat' }).expect(200);
    await start(owner, { branchId: first }).expect(201);
    await owner.patch(url(`/branches/${first}`)).send({ isOpen: false }).expect(200);
    await owner.get('/api/counter/qr').expect(401); // its counter stopped
    await start(owner, { branchId: first }).expect(404);

    const third = await addBranch('Third');
    await owner.patch(url(`/branches/${first}`)).send({ isOpen: true }).expect(409);
    await owner.patch(url(`/branches/${third}`)).send({ isOpen: false }).expect(200);
    const { body } = await owner.patch(url(`/branches/${first}`)).send({ isOpen: true }).expect(200);
    expect(body.limit).toBe(3);
    expect(body.branches.map((b: { name: string; isOpen: boolean }) => [b.name, b.isOpen])).toEqual([
      ['Gariahat', true],
      ['Salt Lake', true],
      ['Park Street', true],
      ['Third', false],
    ]);
  });

  test('two added at the same moment cannot pass the limit', async () => {
    await setLimits(2, 1);
    const answers = await Promise.all(
      ['A', 'B', 'C'].map((name) => owner.post(url('/branches')).send({ name })),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409, 409]);
  });

  test('other owners cannot see, change or use them', async () => {
    const branch = await addBranch('Salt Lake');
    const other = await ownerClient(app, '9822222222');
    await other.get(url('/branches')).expect(404);
    await other.post(url('/branches')).send({ name: 'X' }).expect(404);
    await other.patch(url(`/branches/${branch}`)).send({ name: 'X' }).expect(404);
    const own = (await other.post('/api/shops').send(shopInput).expect(201)).body.shop.id;
    await other.patch(`/api/shops/${own}/branches/${branch}`).send({ name: 'X' }).expect(404);
    await other
      .post(`/api/shops/${own}/counter-devices`)
      .send({ name: 'P', branchId: branch })
      .expect(404);
    await request(app).get(url('/branches')).expect(401);
  });

  test('one card for all branches, and every visit and free item knows its branch', async () => {
    const branch = await addBranch('Salt Lake');
    const branchPhone = await otherPhone();
    await start(owner).expect(201);
    await start(branchPhone, { branchId: branch }).expect(201);
    expect((await branchPhone.get('/api/counter/qr')).body.branchName).toBe('Salt Lake');
    expect((await counters()).map((d) => d.branchName).sort()).toEqual(['Main branch', 'Salt Lake']);

    const { client, phoneKey } = await join(await tokenOn(branchPhone), '9000000001');
    const past = { lastVisitAt: new Date(Date.now() - DAY) };
    await Membership.update(past, { where: {} });
    const token = await tokenOn(owner);
    await client.post('/api/visits/scan').send({ shopId, token, phoneKey }).expect(200);
    const visits = await Visit.findAll({ order: [['createdAt', 'ASC']] });
    expect(visits.map((v) => v.branchId)).toEqual([branch, null]);
    expect(await Membership.count()).toBe(1);

    // The branch inside the QR is signed, so nobody can move a visit to another branch.
    const parts = (await tokenOn(branchPhone)).split('.');
    const moved = [parts[0], parts[1], parts[3]].join('.');
    await client.post('/api/visits/scan').send({ shopId, token: moved, phoneKey }).expect(400);

    await Membership.update({ currentCount: (await theShop()).visitsRequired }, { where: {} });
    await client
      .post('/api/redemptions')
      .send({ shopId, token: await tokenOn(branchPhone), phoneKey })
      .expect(200);
    expect((await Redemption.findOne())!.branchId).toBe(branch);

    const { body } = await owner.get(url(`/dashboard/stats?date=${today}`)).expect(200);
    expect(body.stats.branches).toMatchObject([
      { name: 'Main branch', visits: 1 },
      { name: 'Salt Lake', visits: 1 },
    ]);
  });

  test('a bill QR gives the visit to the branch that made it', async () => {
    const branch = await addBranch('Salt Lake');
    await owner.patch(url('')).send({ minBill: 500 }).expect(200);
    await start(owner, { branchId: branch }).expect(201);
    const { body } = await owner.post('/api/counter/bill-qr').expect(201);
    await join(new URL(body.path, 'http://x').searchParams.get('t')!, '9000000001');
    expect((await Visit.findOne())!.branchId).toBe(branch);
  });

  test('a shop with one branch has no branch numbers', async () => {
    expect((await owner.get(url(`/dashboard/stats?date=${today}`)).expect(200)).body.stats.branches).toEqual([]);
  });
});

describe('counter phones', () => {
  test('over the limit the owner picks the phone that stops', async () => {
    await setLimits(1, 1);
    await start(owner).expect(201);
    const second = await otherPhone();
    expect((await start(second).expect(409)).body.error.code).toBe('COUNTER_LIMIT');
    await owner.get('/api/counter/qr').expect(200); // nothing changed

    const [old] = await counters();
    await start(second, { replaceId: old!.id }).expect(201);
    await owner.get('/api/counter/qr').expect(401);
    await second.get('/api/counter/qr').expect(200);
    expect(await counters()).toHaveLength(1);
  });

  test('the same phone can open its counter again', async () => {
    await setLimits(1, 1);
    await start(owner).expect(201);
    await start(owner).expect(201);
    expect(await counters()).toHaveLength(1);
  });

  test('phones started at the same moment cannot pass the limit', async () => {
    await setLimits(1, 2);
    const phones = [owner];
    for (let i = 0; i < 3; i++) phones.push(await otherPhone());
    const answers = await Promise.all(phones.map((phone) => start(phone)));
    expect(answers.map((a) => a.status).sort()).toEqual([201, 201, 409, 409]);
  });

  test("another shop's phone cannot be stopped", async () => {
    const other = await ownerClient(app, '9822222222');
    const own = (await other.post('/api/shops').send(shopInput).expect(201)).body.shop.id;
    await other.post(`/api/shops/${own}/counter-devices`).send({ name: 'P' }).expect(201);
    const { id } = (await CounterDevice.findOne())!;
    await setLimits(1, 1);
    await start(owner).expect(201);
    await start(await otherPhone(), { replaceId: id }).expect(409);
    await other.get('/api/counter/qr').expect(200);
  });
});

describe('changing the plan', () => {
  test('the free days have the limits of the settings, a plan brings its own', async () => {
    expect(await theShop()).toMatchObject({ maxBranches: 3, maxCounters: 3 });
    await buy(small);
    expect(await theShop()).toMatchObject({ maxBranches: 1, maxCounters: 1 });
    expect(await daysLeft()).toBeGreaterThan(34); // the free days are kept
  });

  test('a bigger plan: the money left becomes days of the new plan', async () => {
    await buy(small);
    await Shop.update({ planEndsAt: new Date(Date.now() + 20 * DAY) }, { where: { id: shopId } });
    const { body } = await owner.get(url('/plan')).expect(200);
    const shown = body.plans.find((p: { planId: string }) => p.planId === big.id).endsAfter;
    await buy(big);
    const ends = (await theShop()).planEndsAt.getTime();
    expect(Math.abs(ends - new Date(shown).getTime())).toBeLessThan(DAY / 10);
    const extra = (20 * 99) / 249; // about 8 days
    expect(await daysLeft()).toBeGreaterThan(27.9 + extra);
    expect(await daysLeft()).toBeLessThan(31.1 + extra);

    // The same plan again just adds its month.
    const before = await daysLeft();
    await buy(big);
    expect(await daysLeft()).toBeGreaterThan(before + 27.9);
  });

  test('a smaller plan closes the newest branches and the extra phones, and deletes nothing', async () => {
    await buy(big);
    const first = await addBranch('Salt Lake');
    await addBranch('Park Street');
    const branchPhone = await otherPhone();
    await start(owner).expect(201);
    await start(branchPhone, { branchId: first }).expect(201);
    await join(await tokenOn(branchPhone), '9000000001');
    const before = await daysLeft();

    await buy(small);
    expect(await daysLeft()).toBeGreaterThan(before + 27.9);
    await branchPhone.get('/api/counter/qr').expect(401);
    await owner.get('/api/counter/qr').expect(200);
    const { body } = await owner.get(url('/branches')).expect(200);
    expect(body.branches.map((b: { isOpen: boolean }) => b.isOpen)).toEqual([true, false, false]);
    expect(await Visit.count()).toBe(1);

    // The owner keeps another branch open instead of the first one.
    await owner.patch(url(`/branches/${first}`)).send({ isOpen: true }).expect(409);
    await owner.patch(url('/branches/main')).send({ isOpen: false }).expect(200);
    await owner.get('/api/counter/qr').expect(401);
    await start(owner).expect(404);
    await owner.patch(url(`/branches/${first}`)).send({ isOpen: true }).expect(200);
    await start(owner, { branchId: first }).expect(201);
    await buy(small); // paying again changes nothing in it
    await owner.get('/api/counter/qr').expect(200);
    await owner.patch(url('/branches/main')).send({ isOpen: true }).expect(409);
  });

  test('cancelling a payment brings the old limits back', async () => {
    const admin = await adminClient();
    await buy(small);
    const id = await buy(big);
    await admin.post(`/api/admin/billing/payments/${id}/cancel`).expect(200);
    expect(await theShop()).toMatchObject({ maxBranches: 1, maxCounters: 1 });
  });
});

describe('the admin', () => {
  test('sets branches and phones of plans, free days and one shop', async () => {
    const admin = await adminClient();
    const plan = {
      months: 3,
      price: 679,
      branches: 3,
      counters: 4,
      oldPrice: null,
      label: null,
      isActive: true,
      isPopular: true,
    };
    await admin.post('/api/admin/billing/plans').send(plan).expect(201);
    const one = { ...plan, branches: 1, counters: 1, price: 269 };
    await admin.post('/api/admin/billing/plans').send(one).expect(201);
    expect(await Plan.count({ where: { isPopular: true } })).toBe(2); // one for each size
    const { body } = await request(app).get('/api/prices').expect(200);
    expect(body.plans.map((p: Plan) => [p.branches, p.months, p.counters])).toEqual([
      [1, 1, 1],
      [1, 3, 1],
      [3, 1, 3],
      [3, 3, 4],
    ]);
    await admin.post('/api/admin/billing/plans').send({ ...plan, branches: 0 }).expect(400);

    await admin
      .put('/api/admin/billing/settings')
      .send({ trialDays: 7, trialBranches: 2, trialCounters: 5, graceDays: 5, supportPhone: null })
      .expect(200);
    const other = await ownerClient(app, '9822222222');
    const { id } = (await other.post('/api/shops').send(shopInput).expect(201)).body.shop;
    expect(await Shop.findByPk(id)).toMatchObject({ maxBranches: 2, maxCounters: 5 });

    await setLimits(1, 1);
    await admin
      .put(`/api/admin/billing/shops/${shopId}/extra-counters`)
      .send({ extraCounters: 1 })
      .expect(200);
    await start(owner).expect(201);
    await start(await otherPhone()).expect(201);
    await start(await otherPhone()).expect(409);
    await buy(small); // the gift stays with a new plan
    expect(await counters()).toHaveLength(2);
  });

  test('a payment by hand can bring a bigger plan', async () => {
    const admin = await adminClient();
    await admin
      .post(`/api/admin/billing/shops/${shopId}/payments`)
      .send({ months: 6, branches: 5, counters: 6, amount: 1999, method: 'upi', note: null })
      .expect(201);
    expect(await theShop()).toMatchObject({ maxBranches: 5, maxCounters: 6 });
    expect(await Payment.findOne()).toMatchObject({ branches: 5, counters: 6 });
  });
});
