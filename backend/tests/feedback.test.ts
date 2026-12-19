import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { AdminAction, BillingSettings } from '../src/modules/billing/billing.model';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Feedback, FeedbackSettings } from '../src/modules/feedback/feedback.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';
let admin: ReturnType<typeof request.agent>;
let owner: Awaited<ReturnType<typeof ownerClient>>;
let customerCookie: string;

beforeEach(async () => {
  await clearDatabase();
  await FeedbackSettings.update({ isOn: true }, { where: { id: 1 } });
  const { gateKey } = await setupAdmin(PASSWORD);
  admin = request.agent(app);
  await admin.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await admin.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);

  owner = await ownerClient(app, '9811111111');
  await owner.post('/api/shops').send(shopInput).expect(201);
  const shop = (await Shop.findOne())!;
  const customer = await Customer.create({ phone: '9000000001', name: 'Rina' });
  await Membership.create({ shopId: shop.id, customerId: customer.id });
  customerCookie = `vc_customer=${await createDevice(customer.id, null)}`;
});
afterAll(() => sequelize.close());

const fromCustomer = (body: object) =>
  request(app).post('/api/feedback/customer').set('Cookie', customerCookie).send(body);

describe('sending', () => {
  test('owners and customers send; the admin sees who, from where, and the shop', async () => {
    await owner
      .post('/api/feedback/owner')
      .set('User-Agent', 'Test phone')
      .send({ kind: 'bug', message: 'The poster does not print.', page: '/owner/poster' })
      .expect(201);
    await fromCustomer({ kind: 'idea', message: 'Please add a dark mode.' }).expect(201);

    const { body } = await admin.get('/api/admin/feedback').expect(200);
    expect(body.counts).toEqual({ new: 2, done: 0 });
    expect(body.isOn).toBe(true);
    const [newest, oldest] = body.items;
    expect(newest).toMatchObject({
      kind: 'idea',
      fromRole: 'customer',
      name: 'Rina',
      phone: '9000000001',
      shops: ['Momo Corner'],
      page: null,
    });
    expect(oldest).toMatchObject({
      kind: 'bug',
      fromRole: 'owner',
      page: '/owner/poster',
      device: 'Test phone',
      shops: ['Momo Corner'],
    });
  });

  test('checks the input and needs a login', async () => {
    await fromCustomer({ kind: 'bug', message: 'hi' }).expect(400);
    await fromCustomer({ kind: 'love', message: 'Nice app, thanks!' }).expect(400);
    await fromCustomer({ kind: 'bug', message: 'x'.repeat(1001) }).expect(400);
    await fromCustomer({ kind: 'bug', message: 'Broken page', page: 'https://evil.com' }).expect(400);
    await request(app).post('/api/feedback/customer').send({ kind: 'bug', message: 'No login here' }).expect(401);
    await request(app).post('/api/feedback/owner').send({ kind: 'bug', message: 'No login here' }).expect(401);
    expect(await Feedback.count()).toBe(0);
  });

  test('at most 5 an hour from one person', async () => {
    for (let i = 0; i < 5; i++) await fromCustomer({ kind: 'other', message: `Message ${i}` }).expect(201);
    await fromCustomer({ kind: 'other', message: 'One too many' }).expect(429);
  });
});

describe('admin', () => {
  test('marks feedback done and back; lists new, done and all', async () => {
    await fromCustomer({ kind: 'bug', message: 'Card does not load.' }).expect(201);
    const { id } = (await Feedback.findOne())!;
    await admin.patch(`/api/admin/feedback/${id}`).send({ done: true }).expect(200);

    expect((await admin.get('/api/admin/feedback')).body.items).toEqual([]);
    expect((await admin.get('/api/admin/feedback?show=done')).body.items).toHaveLength(1);
    expect((await admin.get('/api/admin/feedback?show=all')).body.counts).toEqual({ new: 0, done: 1 });

    await admin.patch(`/api/admin/feedback/${id}`).send({ done: false }).expect(200);
    expect((await admin.get('/api/admin/feedback')).body.items).toHaveLength(1);
    await admin
      .patch('/api/admin/feedback/00000000-0000-4000-8000-000000000000')
      .send({ done: true })
      .expect(404);
  });

  test('turns the feedback button off and on', async () => {
    await admin.put('/api/admin/feedback/settings').send({ isOn: false }).expect(200);
    expect((await request(app).get('/api/feedback')).body).toEqual({ isOn: false });
    await fromCustomer({ kind: 'bug', message: 'Card does not load.' }).expect(403);

    await admin.put('/api/admin/feedback/settings').send({ isOn: true }).expect(200);
    await fromCustomer({ kind: 'bug', message: 'Card does not load.' }).expect(201);
    expect((await AdminAction.findAll()).map((a) => a.text).sort()).toEqual([
      'Turned the feedback button off',
      'Turned the feedback button on',
    ]);
  });

  test('only for the admin', async () => {
    await owner.get('/api/admin/feedback').expect(404);
    await request(app).put('/api/admin/feedback/settings').send({ isOn: false }).expect(404);
  });
});

describe('numbers in the admin menu', () => {
  test('new feedback and shops in their extra days to pay', async () => {
    const badges = async () => (await admin.get('/api/admin/badges').expect(200)).body;
    expect(await badges()).toEqual({ feedback: 0, paymentsDue: 0 });

    await fromCustomer({ kind: 'idea', message: 'Please add a dark mode.' }).expect(201);
    await fromCustomer({ kind: 'bug', message: 'The card does not open.' }).expect(201);
    await BillingSettings.update({ graceDays: 5 }, { where: {} });
    await Shop.update({ planEndsAt: new Date(Date.now() - 24 * 60 * 60 * 1000) }, { where: {} });
    expect(await badges()).toEqual({ feedback: 2, paymentsDue: 1 });

    const { body } = await admin.get('/api/admin/feedback').expect(200);
    await admin.patch(`/api/admin/feedback/${body.items[0].id}`).send({ done: true }).expect(200);
    expect((await badges()).feedback).toBe(1);
    await request(app).get('/api/admin/badges').expect(404);
  });
});

