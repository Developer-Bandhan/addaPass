import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { BillingSettings, Discount, Payment, Plan } from '../src/modules/billing/billing.model';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'correct horse battery';

type Client = Awaited<ReturnType<typeof ownerClient>>;
let owner: Client;
let shop: Shop;
let month: Plan;

beforeEach(async () => {
  await clearDatabase();
  await BillingSettings.update({ trialDays: 30, graceDays: 5, supportPhone: null }, { where: {} });
  await Plan.destroy({ where: {} });
  month = await Plan.create({ months: 1, price: 99 });
  owner = await ownerClient(app, '9811111111');
  const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
  shop = (await Shop.findByPk(body.shop.id))!;
});
afterAll(() => sequelize.close());

async function adminClient() {
  const { gateKey } = await setupAdmin(PASSWORD);
  const client = request.agent(app);
  await client.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await client.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
  return client;
}

const planUrl = (path = '') => `/api/shops/${shop.id}/plan${path}`;
const endPlan = (daysAgo: number) =>
  shop.update({ planEndsAt: new Date(Date.now() - daysAgo * DAY) });
const start = (code: string | null = null, planId = month.id) =>
  owner.post(planUrl('/payments')).send({ planId, code });
const finish = (paymentId: string, proof = 'success') =>
  owner.post(planUrl(`/payments/${paymentId}/complete`)).send({ proof });

async function pay(code: string | null = null) {
  const { body } = await start(code).expect(201);
  return (await finish(body.payment.id).expect(200)).body;
}

const discount = (values: object = {}) =>
  Discount.create({
    title: 'Diwali',
    code: null,
    kind: 'percent',
    value: 20,
    endsOn: null,
    maxUses: null,
    isFirstOnly: false,
    isActive: true,
    ...values,
  });

const daysUntil = (date: string | Date) => (new Date(date).getTime() - Date.now()) / DAY;

describe('the plan of a shop', () => {
  test('a new shop starts with free days', async () => {
    const { body } = await owner.get(planUrl()).expect(200);
    expect(body).toMatchObject({
      plan: { status: 'trial' },
      canPayOnline: true,
      payments: [],
      plans: [{ months: 1, price: 99, amount: 99 }],
    });
    expect(daysUntil(body.plan.endsAt)).toBeCloseTo(30, 1);
  });

  test('other owners and visitors cannot see it or pay for it', async () => {
    const other = await ownerClient(app, '9822222222');
    await other.get(planUrl()).expect(404);
    await other.post(planUrl('/payments')).send({ planId: month.id, code: null }).expect(404);
    await request(app).get(planUrl()).expect(401);
  });

  test('prices on the website need no login', async () => {
    await discount({ isFirstOnly: true });
    await discount({ code: 'SECRET50', value: 50 });
    const { body, text } = await request(app).get('/api/prices').expect(200);
    expect(body).toMatchObject({ trialDays: 30, plans: [{ price: 99, amount: 79 }] });
    expect(text).not.toContain('SECRET50');
  });
});

describe('paying', () => {
  test('paying early adds the month to the end of the free days', async () => {
    const before = shop.planEndsAt;
    const { payment, plan } = await pay();
    expect(payment).toMatchObject({ status: 'paid', amount: 99, months: 1 });
    expect(plan.status).toBe('active');
    const added = (new Date(plan.endsAt).getTime() - before.getTime()) / DAY;
    expect(added).toBeGreaterThanOrEqual(28);
    expect(added).toBeLessThanOrEqual(31);
  });

  test('in the extra days the month follows the old end, after a stop it starts today', async () => {
    await endPlan(3);
    expect(daysUntil((await pay()).plan.endsAt)).toBeLessThan(28.1);
    await endPlan(40);
    expect(daysUntil((await pay()).plan.endsAt)).toBeGreaterThan(27.9);
  });

  test('a payment counts once, also when it is finished many times at once', async () => {
    const { body } = await start().expect(201);
    const results = await Promise.all(Array.from({ length: 6 }, () => finish(body.payment.id)));
    expect(new Set(results.map((r) => r.body.plan.endsAt)).size).toBe(1);
    expect(daysUntil(results[0]!.body.plan.endsAt)).toBeLessThan(62);
  });

  test('a failed payment changes nothing and cannot become paid later', async () => {
    const { body } = await start().expect(201);
    expect((await finish(body.payment.id, 'failed')).body.payment.status).toBe('failed');
    const again = (await finish(body.payment.id)).body;
    expect(again).toMatchObject({ payment: { status: 'failed' }, plan: { status: 'trial' } });
  });

  test('a payment of another shop cannot be finished', async () => {
    const { body } = await start().expect(201);
    const other = await ownerClient(app, '9822222222');
    const { body: created } = await other.post('/api/shops').send(shopInput);
    await other
      .post(`/api/shops/${created.shop.id}/plan/payments/${body.payment.id}/complete`)
      .send({ proof: 'success' })
      .expect(404);
  });

  test('the price comes from the server, and a plan that is off cannot be bought', async () => {
    const { body } = await owner
      .post(planUrl('/payments'))
      .send({ planId: month.id, code: null, amount: 1, price: 1 })
      .expect(201);
    expect(body.payment.amount).toBe(99);
    await month.update({ isActive: false });
    await start().expect(404);
  });
});

describe('discounts', () => {
  const quote = (code: string | null) =>
    owner.post(planUrl('/quote')).send({ planId: month.id, code });

  test('the one that saves the most is used', async () => {
    await discount({ value: 10 });
    await discount({ title: 'Flat', kind: 'rupees', value: 40 });
    const { body } = await quote(null).expect(200);
    expect(body.price).toMatchObject({ discount: 40, amount: 59, discountTitle: 'Flat' });
  });

  test('a code works once for a shop, in small letters too', async () => {
    await discount({ code: 'DIWALI', value: 50 });
    expect((await quote('diwali').expect(200)).body.price.amount).toBe(49);
    await pay('DIWALI');
    expect((await quote('DIWALI').expect(400)).body.error.code).toBe('WRONG_CODE');
  });

  test('old, used up, first-time and switched off ones do not work', async () => {
    const all = await Promise.all([
      discount({ code: 'OLD', endsOn: '2020-01-01' }),
      discount({ code: 'OFF', isActive: false }),
      discount({ code: 'FIRST', isFirstOnly: true }),
      discount({ code: 'LIMIT', maxUses: 1 }),
    ]);
    await Payment.create({
      shopId: shop.id,
      months: 1,
      price: 99,
      amount: 79,
      discount: 20,
      discountId: all[3].id,
      method: 'online',
      status: 'paid',
      paidAt: new Date(),
    });
    for (const { code } of all) await quote(code).expect(400);
  });

  test('a free month needs no payment window', async () => {
    await discount({ code: 'FREE', value: 100 });
    const { body } = await start('FREE').expect(201);
    expect(body).toMatchObject({ window: null, payment: { status: 'paid', amount: 0 } });
    expect(body.plan.status).toBe('active');
  });

  test('an offer for some plans works only on them, also with a code, on the website and when paying', async () => {
    const three = await Plan.create({ months: 3, price: 269 });
    await discount({ code: 'FREE1', value: 100, planIds: [month.id] });
    await discount({ title: 'Big', value: 10, planIds: [three.id] });

    // The 100% code gives the 1 month plan free, and is refused for 3 months.
    expect((await quote('FREE1').expect(200)).body.price.amount).toBe(0);
    const refused = await owner.post(planUrl('/quote')).send({ planId: three.id, code: 'FREE1' }).expect(400);
    expect(refused.body.error.code).toBe('CODE_NOT_FOR_PLAN');
    expect(refused.body.error.message).toBe('This code works only on the 1 month (₹99) plan.');
    await start('FREE1', three.id).expect(400);
    expect(await Payment.count()).toBe(0);

    // The offer for everyone with a plan list: only the 3 month plan gets 10% off.
    const site = await request(app).get('/api/prices').expect(200);
    expect(site.body.plans).toMatchObject([
      { months: 1, amount: 99, discount: 0 },
      { months: 3, amount: 242, discountTitle: 'Big' },
    ]);
  });

  test('the admin saves the plans of an offer; none chosen or a deleted plan is refused', async () => {
    const admin = await adminClient();
    const offer = {
      title: 'Try free',
      code: 'TRY',
      kind: 'percent',
      value: 100,
      endsOn: null,
      maxUses: null,
      isFirstOnly: true,
      isActive: true,
    };
    const base = '/api/admin/billing/discounts';
    await admin.post(base).send({ ...offer, planIds: [] }).expect(400);
    await admin.post(base).send({ ...offer, planIds: ['00000000-0000-4000-8000-000000000000'] }).expect(400);
    await admin.post(base).send({ ...offer, planIds: [month.id, month.id] }).expect(201);
    expect((await Discount.findOne({ where: { code: 'TRY' } }))?.planIds).toEqual([month.id]);
    // Without planIds it is for every plan, as before.
    await admin.post(base).send({ ...offer, code: 'ALL' }).expect(201);
    expect((await Discount.findOne({ where: { code: 'ALL' } }))?.planIds).toBeNull();
  });
});

describe('after the last day', () => {
  const scan = (client: Client | ReturnType<typeof request.agent>) =>
    client
      .post('/api/visits/scan')
      .send({ shopId: shop.id, token: createQrToken(shop, Date.now()).token });

  async function member() {
    const client = request.agent(app);
    await scan(client).expect(200);
    await client
      .post('/api/customers/join')
      .send({ shopId: shop.id, source: 'scan', name: 'Rahul', phone: '9000000001', code: '1234' })
      .expect(201);
    await Membership.update({ lastVisitAt: new Date(Date.now() - DAY) }, { where: {} });
    return client;
  }

  test('everything works in the extra days', async () => {
    const client = await member();
    await endPlan(4);
    expect((await owner.get(planUrl())).body.plan.status).toBe('due');
    expect((await scan(client).expect(200)).body.status).toBe('counted');
  });

  test('then visits, new members and offers stop', async () => {
    const client = await member();
    const { id } = (await Membership.findOne())!;
    await endPlan(6);

    const scanned = await scan(client).expect(200);
    expect(scanned.body).toMatchObject({ status: 'paused', card: { count: 1 } });
    expect(await Visit.count()).toBe(1);

    const stranger = request.agent(app);
    expect((await scan(stranger).expect(403)).body.error.code).toBe('SHOP_PAUSED');
    await stranger.get(`/api/cards/${shop.id}`).expect(403);

    const offer = await owner
      .post(`/api/shops/${shop.id}/notifications`)
      .send({ title: 'Hi', body: 'Free tea', audience: 'all' });
    expect([offer.status, offer.body.error?.code]).toEqual([403, 'PLAN_ENDED']);
    const { customerId } = (await Membership.findByPk(id))!;
    const changed = await owner
      .post(`/api/shops/${shop.id}/dashboard/customers/${customerId}/adjust`)
      .send({ delta: 1, reason: 'Missed' });
    expect([changed.status, changed.body.error?.code]).toEqual([403, 'PLAN_ENDED']);
  });

  test('someone who scanned before the stop cannot join after it', async () => {
    const client = request.agent(app);
    await scan(client).expect(200);
    await endPlan(6);
    await client
      .post('/api/customers/join')
      .send({ shopId: shop.id, source: 'scan', name: 'Rahul', phone: '9000000001', code: '1234' })
      .expect(403);
    expect(await Membership.count()).toBe(0);
  });

  test('cards, earned free items, customer list and paying still work', async () => {
    const client = await member();
    await Membership.update({ currentCount: 5 }, { where: {} });
    await endPlan(6);
    expect((await client.get('/api/cards').expect(200)).body.cards).toHaveLength(1);
    expect((await scan(client)).body.card.isRewardReady).toBe(true);
    await client
      .post('/api/redemptions')
      .send({ shopId: shop.id, token: createQrToken(shop, Date.now()).token })
      .expect(200);
    await owner.get(`/api/shops/${shop.id}/dashboard/customers`).expect(200);

    expect((await pay()).plan.status).toBe('active');
    expect((await scan(client).expect(200)).body.status).toBe('counted');
  });
});

describe('admin', () => {
  const base = '/api/admin/billing';

  test('only the admin can open it', async () => {
    await owner.get(`${base}/setup`).expect(404);
    await owner.post(`${base}/shops/${shop.id}/payments`).send({}).expect(404);
  });

  test('changes rules, plans and offers', async () => {
    const admin = await adminClient();
    await admin
      .put(`${base}/settings`)
      .send({ trialDays: 14, graceDays: 2, supportPhone: '9876543210' })
      .expect(200);
    const year = { months: 12, price: 999, oldPrice: 1188, label: 'Best value', isActive: true };
    await admin.post(`${base}/plans`).send(year).expect(201);
    await admin.post(`${base}/plans`).send({ ...year, oldPrice: 500 }).expect(400);
    await admin.put(`${base}/plans/${month.id}`).send({ ...year, months: 1, price: 149, oldPrice: null }).expect(200);
    const offer = {
      title: 'New year',
      code: 'ny27',
      kind: 'percent',
      value: 25,
      endsOn: '2099-01-05',
      maxUses: 10,
      isFirstOnly: false,
      isActive: true,
    };
    await admin.post(`${base}/discounts`).send(offer).expect(201);
    await admin.post(`${base}/discounts`).send(offer).expect(409);
    await admin.post(`${base}/discounts`).send({ ...offer, code: 'X99', value: 120 }).expect(400);

    const { body } = await admin.get(`${base}/setup`).expect(200);
    expect(body).toMatchObject({
      settings: { trialDays: 14, graceDays: 2, supportPhone: '9876543210' },
      plans: [{ months: 1, price: 149 }, { months: 12, label: 'Best value' }],
      discounts: [{ code: 'NY27', endsOn: '2099-01-05', uses: 0 }],
      onlinePayment: 'test',
    });

    await admin.delete(`${base}/plans/${month.id}`).expect(200);
    await admin.delete(`${base}/discounts/${body.discounts[0].id}`).expect(200);
    await admin.delete(`${base}/discounts/${body.discounts[0].id}`).expect(404);
    const site = await request(app).get('/api/prices');
    expect(site.body).toMatchObject({ trialDays: 14, plans: [{ months: 12 }] });
    const activity = await admin.get('/api/admin/activity?type=admin').expect(200);
    expect(activity.body.items).toHaveLength(6);
  }, 30_000);

  test('one plan at most is most popular, and the website shows which', async () => {
    const admin = await adminClient();
    const plan = { months: 3, price: 269, oldPrice: null, label: null, isActive: true };
    await admin.post(`${base}/plans`).send({ ...plan, isPopular: true }).expect(201);
    const three = await Plan.findOne({ where: { months: 3 } });
    expect(three?.isPopular).toBe(true);

    // Marking the 1 month plan takes the mark from the 3 month plan.
    await admin
      .put(`${base}/plans/${month.id}`)
      .send({ months: 1, price: 99, oldPrice: null, label: null, isActive: true, isPopular: true })
      .expect(200);
    const { body } = await admin.get(`${base}/setup`).expect(200);
    expect(body.plans).toMatchObject([
      { months: 1, isPopular: true },
      { months: 3, isPopular: false },
    ]);
    const site = await request(app).get('/api/prices').expect(200);
    expect(site.body.plans).toMatchObject([
      { months: 1, isPopular: true },
      { months: 3, isPopular: false },
    ]);

    // Saving without the field leaves no plan popular there; the database refuses two.
    await admin.put(`${base}/plans/${month.id}`).send({ ...plan, months: 1, price: 99 }).expect(200);
    expect(await Plan.count({ where: { isPopular: true } })).toBe(0);
    await Plan.update({ isPopular: true }, { where: { id: month.id } });
    await expect(Plan.update({ isPopular: true }, { where: { months: 3 } })).rejects.toThrow();
  });

  test('enters a payment, cancels it and sets a date', async () => {
    const admin = await adminClient();
    const before = shop.planEndsAt.toISOString();
    const url = `${base}/shops/${shop.id}`;
    await admin
      .post(`${url}/payments`)
      .send({ months: 3, amount: 250, method: 'cash', note: 'Paid at shop' })
      .expect(201);
    expect((await admin.get(`${base}/summary`)).body).toEqual({
      thisMonth: 250,
      total: 250,
      statuses: { trial: 0, active: 1, due: 0, stopped: 0 },
    });

    const { body } = await admin.get(`${base}/payments?shopId=${shop.id}`).expect(200);
    expect(body.payments).toMatchObject([{ amount: 250, method: 'cash', note: 'Paid at shop' }]);
    const cancelUrl = `${base}/payments/${body.payments[0].id}/cancel`;
    expect((await admin.post(cancelUrl).expect(200)).body.isDateRestored).toBe(true);
    await admin.post(cancelUrl).expect(409);
    await shop.reload();
    expect([shop.planEndsAt.toISOString(), shop.isTrial]).toEqual([before, true]);

    await admin.put(`${url}/end`).send({ endsOn: '2026-02-31', reason: 'x' }).expect(400);
    const changed = await admin
      .put(`${url}/end`)
      .send({ endsOn: '2020-01-31', reason: 'Closed' })
      .expect(200);
    expect(changed.body.plan).toMatchObject({
      status: 'stopped',
      endsAt: '2020-01-31T18:29:59.000Z',
    });
    const names = async (filter: string) =>
      (await admin.get(`/api/admin/shops?filter=${filter}`).expect(200)).body.shops.length;
    expect([await names('stopped'), await names('trial')]).toEqual([1, 0]);
  }, 30_000);
});
