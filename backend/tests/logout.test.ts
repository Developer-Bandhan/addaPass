import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { AdminAction } from '../src/modules/billing/billing.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PHONE = '9811111111';
const PASSWORD = 'correct horse battery';

beforeEach(clearDatabase);
afterAll(() => sequelize.close());

/** The same owner on another phone. */
async function samePhoneElsewhere() {
  const client = request.agent(app);
  await client.post('/api/owners/login').send({ phone: PHONE, code: '1234' }).expect(200);
  return client;
}

describe('admin', () => {
  async function adminClient(stepsAgo: number) {
    const client = request.agent(app);
    await client.get(`/api/admin/gate/${gateKey}`).expect(302);
    const code = totpCode((await Admin.findOne())!.totpSecret, currentStep() - stepsAgo);
    await client.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
    return client;
  }
  let gateKey: string;
  beforeEach(async () => {
    ({ gateKey } = await setupAdmin(PASSWORD));
  });

  test('logs out on the other devices', async () => {
    const old = await adminClient(1);
    const now = await adminClient(0);
    expect((await now.get('/api/admin/me').expect(200)).body.otherDevices).toBe(1);
    expect((await now.post('/api/admin/logout-others').expect(200)).body.count).toBe(1);
    await old.get('/api/admin/me').expect(401);
    expect((await now.get('/api/admin/me').expect(200)).body.otherDevices).toBe(0);
  });

  test('logs a shop owner out on all phones, and notes it', async () => {
    const owner = await ownerClient(app, PHONE);
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    await samePhoneElsewhere();
    const other = await ownerClient(app, '9822222222');
    const admin = await adminClient(0);

    const shopUrl = `/api/admin/shops/${body.shop.id}`;
    expect((await admin.get(shopUrl).expect(200)).body.shop.ownerLogins).toBe(2);
    expect((await admin.post(`${shopUrl}/logout-owner`).expect(200)).body.count).toBe(2);

    await owner.get('/api/owners/me').expect(401);
    await other.get('/api/owners/me').expect(200);
    expect((await admin.get(shopUrl).expect(200)).body.shop.ownerLogins).toBe(0);
    expect(await AdminAction.count({ where: { shopId: body.shop.id } })).toBe(1);
  });

  test('only for the admin', async () => {
    const owner = await ownerClient(app, PHONE);
    const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
    await owner.post(`/api/admin/shops/${body.shop.id}/logout-owner`).expect(404);
    await owner.get('/api/owners/me').expect(200);
  });
});
