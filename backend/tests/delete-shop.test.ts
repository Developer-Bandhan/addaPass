import { access, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { QueryTypes } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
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
const OFFER_IMAGE = '11111111-1111-4111-8111-111111111111.jpg';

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

async function createShop(phone: string, name: string) {
  const owner = await ownerClient(app, phone);
  const { body } = await owner.post('/api/shops').send({ ...shopInput, name }).expect(201);
  return { owner, shopId: body.shop.id as string };
}

async function join(customer: Client, shopId: string) {
  const shop = (await Shop.findByPk(shopId))!;
  await customer.post('/api/visits/scan').send({ shopId, token: createQrToken(shop).token }).expect(200);
  await customer
    .post('/api/customers/join')
    .send({ shopId, source: 'scan', name: 'Rahul', phone: '9822222222', code: '1234' })
    .expect(201);
}

/** Every table with a shop_id, asked from the database, so a table added later is checked too. */
async function tablesOfShops(): Promise<string[]> {
  const rows = await sequelize.query<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.columns
     WHERE table_schema = 'public' AND column_name = 'shop_id' ORDER BY 1`,
    { type: QueryTypes.SELECT },
  );
  return rows.map((row) => row.name);
}

async function rowsOf(table: string, shopId: string): Promise<number> {
  const [row] = await sequelize.query<{ n: number }>(
    `SELECT count(*)::int AS n FROM ${table} WHERE shop_id = :shopId`,
    { replacements: { shopId }, type: QueryTypes.SELECT },
  );
  return row!.n;
}

/** Puts a row of this shop in every table that has a shop_id. */
async function fillTables(shopId: string) {
  await sequelize.query(
    `INSERT INTO notifications (shop_id, title, body, image_url, audience, status)
       VALUES (:shopId, 'Offer', 'Today', '/api/uploads/${OFFER_IMAGE}', 'all', 'sent');
     INSERT INTO notification_recipients (notification_id, customer_id)
       SELECT n.id, c.id FROM notifications n, customers c WHERE n.shop_id = :shopId;
     UPDATE visits SET notification_id = (SELECT id FROM notifications WHERE shop_id = :shopId)
       WHERE shop_id = :shopId;
     INSERT INTO redemptions (shop_id, customer_id, status, reward_text)
       SELECT :shopId, id, 'active', 'Momo' FROM customers;
     INSERT INTO count_adjustments (shop_id, customer_id, owner_id, delta, reason)
       SELECT :shopId, c.id, s.owner_id, 1, 'Test' FROM customers c, shops s WHERE s.id = :shopId;
     INSERT INTO payments (shop_id, months, price, discount, amount, method, status, paid_at)
       VALUES (:shopId, 1, 99, 99, 0, 'online', 'paid', now());
     INSERT INTO admin_actions (shop_id, text) VALUES (:shopId, 'Old note');
     INSERT INTO branches (id, shop_id, name, created_at) VALUES (gen_random_uuid(), :shopId, 'Second', now());
     INSERT INTO otp_sends (phone, purpose, shop_id, is_sms) VALUES ('9822222222', 'customer', :shopId, false);`,
    { replacements: { shopId } },
  );
}

describe('deleting a shop', () => {
  test('removes everything of this shop and nothing of another', async () => {
    const admin = await adminClient();
    const { owner, shopId } = await createShop('9811111111', 'Friend Shop');
    const other = await createShop('9833333333', 'Real Shop');
    await owner.post(`/api/shops/${shopId}/counter-devices`).send({ name: 'Counter' }).expect(201);
    const customer = request.agent(app);
    await join(customer, shopId);
    await join(customer, other.shopId);
    await fillTables(shopId);
    await mkdir(env.uploadDir, { recursive: true });
    const image = path.join(env.uploadDir, OFFER_IMAGE);
    await writeFile(image, 'x');

    await admin.delete(`/api/admin/shops/${shopId}`).expect(200);

    for (const table of await tablesOfShops()) expect([table, await rowsOf(table, shopId)]).toEqual([table, 0]);
    await expect(access(image)).rejects.toThrow();
    await admin.get(`/api/admin/shops/${shopId}`).expect(404);
    await admin.delete(`/api/admin/shops/${shopId}`).expect(404);

    // The other shop and the customer's card there are untouched.
    const list = await admin.get('/api/admin/shops').expect(200);
    expect(list.body.shops).toMatchObject([{ id: other.shopId, members: 1, visits: 1 }]);
    const { body } = await customer.get('/api/cards').expect(200);
    expect(body.cards).toHaveLength(1);

    const [note] = await AdminAction.findAll();
    expect(note).toMatchObject({ shopId: null, text: 'Deleted the shop Friend Shop' });
    await admin.get('/api/admin/activity').expect(200);

    // The owner is still logged in, and can make a new shop.
    expect((await owner.get('/api/shops').expect(200)).body.shops).toEqual([]);
    await owner.post('/api/shops').send(shopInput).expect(201);
  });

  test('a shop that paid money stays, until the payment is cancelled', async () => {
    const admin = await adminClient();
    const { shopId } = await createShop('9811111111', 'Paying Shop');
    await sequelize.query(
      `INSERT INTO payments (shop_id, months, price, amount, method, status, paid_at)
       VALUES (:shopId, 1, 99, 99, 'cash', 'paid', now())`,
      { replacements: { shopId } },
    );
    const refused = await admin.delete(`/api/admin/shops/${shopId}`).expect(409);
    expect(refused.body.error.code).toBe('SHOP_HAS_PAID');
    expect(await Shop.count()).toBe(1);

    await sequelize.query(`UPDATE payments SET status = 'cancelled'`);
    await admin.delete(`/api/admin/shops/${shopId}`).expect(200);
    expect(await Shop.count()).toBe(0);
  });

  test('only the admin can do it', async () => {
    const { owner, shopId } = await createShop('9811111111', 'Friend Shop');
    await owner.delete(`/api/admin/shops/${shopId}`).expect(404);
    expect(await Shop.count()).toBe(1);
  });
});
