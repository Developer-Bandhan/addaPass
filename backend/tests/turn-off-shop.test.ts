import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { setupAdmin } from '../src/modules/admin/admin-auth.service';
import { Admin } from '../src/modules/admin/admin.model';
import { currentStep, totpCode } from '../src/modules/admin/totp';
import { AdminAction } from '../src/modules/billing/billing.model';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { Shop } from '../src/modules/shops/shop.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const PASSWORD = 'correct horse battery';

type Client = ReturnType<typeof request.agent>;

beforeEach(clearDatabase);
afterAll(() => sequelize.close());

async function adminClient() {
  const { gateKey } = await setupAdmin(PASSWORD);
  const client = request.agent(app);
  await client.get(`/api/admin/gate/${gateKey}`).expect(302);
  const code = totpCode((await Admin.findOne())!.totpSecret, currentStep());
  await client.post('/api/admin/login').send({ password: PASSWORD, code }).expect(200);
  return client;
}

/** An owner with a shop, a running counter phone and one customer who joined. */
async function shopWithCustomer() {
  const owner = await ownerClient(app, '9811111111');
  const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
  const shopId: string = body.shop.id;
  await owner.post(`/api/shops/${shopId}/counter-devices`).send({ name: 'Counter' }).expect(201);

  const customer = request.agent(app);
  const shop = (await Shop.findByPk(shopId))!;
  await customer
    .post('/api/visits/scan')
    .send({ shopId, token: createQrToken(shop).token })
    .expect(200);
  await customer
    .post('/api/customers/join')
    .send({ shopId, source: 'scan', name: 'Rahul', phone: '9822222222', code: '1234' })
    .expect(201);
  return { owner, customer, shopId };
}

/** Returns the answer's status: awaiting the request itself would send it. */
async function scanAgain(customer: Client, shopId: string): Promise<number> {
  const shop = (await Shop.findByPk(shopId))!;
  const res = await customer.post('/api/visits/scan').send({ shopId, token: createQrToken(shop).token });
  return res.status;
}

describe('turning a shop off', () => {
  test('stops the owner app, the counter, scans and the card; turning it on brings all back', async () => {
    const admin = await adminClient();
    const { owner, customer, shopId } = await shopWithCustomer();
    const url = `/api/admin/shops/${shopId}`;

    await admin.post(`${url}/turn-off`).send({ reason: '' }).expect(400);
    const off = await admin.post(`${url}/turn-off`).send({ reason: 'Not a food shop' }).expect(200);
    expect(off.body.shop).toMatchObject({ turnedOffReason: 'Not a food shop' });
    expect(off.body.shop.turnedOffAt).not.toBeNull();

    // The owner sees that it is off, and can use nothing.
    const listed = await owner.get('/api/shops').expect(200);
    expect(listed.body.shops).toMatchObject([{ id: shopId, isTurnedOff: true }]);
    expect((await owner.get(`/api/shops/${shopId}`).expect(403)).body.error.code).toBe('SHOP_TURNED_OFF');
    await owner.get(`/api/shops/${shopId}/dashboard/today`).expect(403);
    await owner.post('/api/shops').send(shopInput).expect(409); // no second shop instead

    // The counter shows no QR, a scan finds no shop, and the card is gone from My cards.
    expect((await owner.get('/api/counter/qr').expect(401)).body.error.code).toBe('COUNTER_OFF');
    expect(await scanAgain(customer, shopId)).toBe(404);
    expect((await customer.get('/api/cards').expect(200)).body.cards).toEqual([]);

    // In the admin list with the "off" filter.
    const offList = await admin.get('/api/admin/shops?filter=off').expect(200);
    expect(offList.body.shops).toMatchObject([{ id: shopId }]);
    expect((await admin.get('/api/admin/shops?filter=all').expect(200)).body.total).toBe(1);

    await admin.post(`${url}/turn-on`).expect(200);
    expect((await owner.get('/api/shops').expect(200)).body.shops[0].isTurnedOff).toBe(false);
    await owner.get(`/api/shops/${shopId}`).expect(200);
    await owner.get('/api/counter/qr').expect(200);
    expect((await customer.get('/api/cards').expect(200)).body.cards).toHaveLength(1);
    expect((await admin.get('/api/admin/shops?filter=off').expect(200)).body.shops).toEqual([]);

    const notes = await AdminAction.findAll({ where: { shopId }, order: [['createdAt', 'ASC']] });
    expect(notes.map((n) => n.text)).toEqual(['Turned the shop off: Not a food shop', 'Turned the shop on again']);
  });

  test('only the admin can do it', async () => {
    const { owner, shopId } = await shopWithCustomer();
    await owner.post(`/api/admin/shops/${shopId}/turn-off`).send({ reason: 'x' }).expect(404);
    expect((await Shop.findByPk(shopId))!.turnedOffAt).toBeNull();
  });
});
