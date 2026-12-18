import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { AdminAction } from '../src/modules/billing/billing.model';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { OfferSettings } from '../src/modules/notifications/offer-settings.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';
let admin: ReturnType<typeof request.agent>;
let owner: Awaited<ReturnType<typeof ownerClient>>;
let shopId: string;

beforeEach(async () => {
  await clearDatabase();
  await OfferSettings.update({ perMonth: 8, perDay: 1, unlimited: false }, { where: { id: 1 } });
  const { gateKey } = await setupAdmin(PASSWORD);
  admin = request.agent(app);
  await admin.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await admin.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
  owner = await ownerClient(app, '9811111111');
  shopId = (await owner.post('/api/shops').send(shopInput).expect(201)).body.shop.id;
});
afterAll(() => sequelize.close());

const quota = async () => (await owner.get(`/api/shops/${shopId}/notifications/quota`)).body.quota;

test('the limits for all shops', async () => {
  expect((await admin.get('/api/admin/offers/settings')).body.settings).toEqual({ id: 1, perMonth: 8, perDay: 1, unlimited: false });
  await admin.put('/api/admin/offers/settings').send({ perMonth: 12, perDay: 2, unlimited: false }).expect(200);
  expect(await quota()).toMatchObject({ perMonth: 12, perDay: 2 });
  expect(await AdminAction.count()).toBe(1);
  await admin.put('/api/admin/offers/settings').send({ perMonth: 101, perDay: 2, unlimited: false }).expect(400);
});

test("one shop: own limits, extra offers, stopped, and back to the usual", async () => {
  const url = `/api/admin/offers/shops/${shopId}`;
  await admin.put(url).send({ perMonth: 20, perDay: null, extra: 3, stopped: false, unlimited: false }).expect(200);
  expect(await quota()).toMatchObject({ perMonth: 20, perDay: 1, extra: 3 });
  const { body } = await admin.get(url).expect(200);
  expect(body.own).toEqual({ perMonth: 20, perDay: null, extra: 3, stopped: false, unlimited: false });
  expect(body.defaults).toMatchObject({ perMonth: 8, perDay: 1 });

  await admin.put(url).send({ perMonth: null, perDay: null, extra: 3, stopped: true, unlimited: false }).expect(200);
  expect(await quota()).toMatchObject({ perMonth: 8, stopped: true, canSend: false });
  const notes = (await AdminAction.findAll({ order: [['createdAt', 'ASC']] })).map((a) => a.text);
  expect(notes).toEqual([
    'Offers: set its offer limits: 20 in 30 days, usual a day, set its extra offers to 3',
    'Offers: stopped its offers, set its offer limits back to the ones for all shops',
  ]);
  await admin.put(`/api/admin/offers/shops/${crypto.randomUUID()}`).send({ perMonth: null, perDay: null, extra: 0, stopped: false, unlimited: false }).expect(404);
});

test('only the admin', async () => {
  await owner.put('/api/admin/offers/settings').send({ perMonth: 100, perDay: 10, unlimited: true }).expect(404);
  await owner.put(`/api/admin/offers/shops/${shopId}`).send({ perMonth: null, perDay: null, extra: 50, stopped: false, unlimited: false }).expect(404);
  expect((await Shop.findByPk(shopId))!.extraOffers).toBe(0);
});

describe('no limit', () => {
  const sendOffer = () =>
    owner.post(`/api/shops/${shopId}/notifications`).send({ title: 'Hi', body: 'Offer', audience: 'all' });

  beforeEach(async () => {
    // Someone who can receive offers.
    const customer = await Customer.create({ phone: '9000000001', name: 'C' });
    await Membership.create({ shopId, customerId: customer.id, lastVisitAt: new Date() });
    await request(app)
      .post('/api/push')
      .set('Cookie', `vc_customer=${await createDevice(customer.id, null)}`)
      .send({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) } })
      .expect(200);
  });

  test('for all shops with one switch', async () => {
    await admin.put('/api/admin/offers/settings').send({ perMonth: 8, perDay: 1, unlimited: true }).expect(200);
    for (let i = 0; i < 4; i++) await sendOffer().expect(202);
    expect(await quota()).toMatchObject({ unlimited: true, canSend: true, usedToday: 4 });
    expect(await AdminAction.findOne({ order: [['createdAt', 'DESC']] })).toMatchObject({
      text: 'Changed the offer limits for all shops: no limit',
    });
    await admin.put('/api/admin/offers/settings').send({ perMonth: 8, perDay: 1, unlimited: false }).expect(200);
    expect((await sendOffer().expect(429)).body.error.code).toBe('OFFER_LIMIT');
  });

  test('for one shop, but a stopped shop still cannot send', async () => {
    const url = `/api/admin/offers/shops/${shopId}`;
    await admin.put(url).send({ perMonth: null, perDay: null, extra: 0, stopped: false, unlimited: true }).expect(200);
    for (let i = 0; i < 3; i++) await sendOffer().expect(202);
    expect(await Notification.count({ where: { isExtra: true } })).toBe(0);
    await admin.put(url).send({ perMonth: null, perDay: null, extra: 0, stopped: true, unlimited: true }).expect(200);
    expect((await sendOffer().expect(403)).body.error.code).toBe('OFFERS_STOPPED');
  });
});
