import { rm } from 'node:fs/promises';
import request from 'supertest';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { env } from '../src/config/env';
import { sequelize } from '../src/database';
import { Shop } from '../src/modules/shops/shop.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
beforeEach(clearDatabase);
afterAll(async () => {
  await sequelize.close();
  await rm(env.uploadDir, { recursive: true, force: true });
});

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test('owner creates and edits a shop; qr_secret is never sent', async () => {
  const client = await ownerClient(app, '9811111111');
  const created = await client.post('/api/shops').send(shopInput).expect(201);
  expect(created.body.shop).toMatchObject({ ...shopInput, visitsRequired: 5, visitGapMinutes: 30 });
  const url = `/api/shops/${created.body.shop.id}`;

  const edited = await client
    .patch(url)
    .send({ visitsRequired: 8, visitGapMinutes: 45, name: ' New ' })
    .expect(200);
  expect(edited.body.shop).toMatchObject({
    visitsRequired: 8,
    visitGapMinutes: 45,
    name: 'New',
    rewardText: '1 Plate Momo',
  });

  const list = await client.get('/api/shops').expect(200);
  expect(list.body.shops).toHaveLength(1);

  const { qrSecret } = (await Shop.findOne())!;
  expect(qrSecret).toHaveLength(64);
  for (const res of [created, edited, list]) {
    expect(res.text).not.toContain(qrSecret);
    expect(res.text).not.toMatch(/qr_?secret/i);
  }
});

test('clients cannot set qrSecret or ownerId', async () => {
  const client = await ownerClient(app, '9811111111');
  const { body } = await client.post('/api/shops').send(shopInput);
  const before = (await Shop.findOne())!;
  await client
    .patch(`/api/shops/${body.shop.id}`)
    .send({ qrSecret: 'hacked', ownerId: '11111111-1111-4111-8111-111111111111' })
    .expect(200);
  const after = (await Shop.findOne())!;
  expect([after.qrSecret, after.ownerId]).toEqual([before.qrSecret, before.ownerId]);
});

test('another owner can neither read nor edit the shop', async () => {
  const first = await ownerClient(app, '9811111111');
  const second = await ownerClient(app, '9822222222');
  const { body } = await first.post('/api/shops').send(shopInput);
  const url = `/api/shops/${body.shop.id}`;

  await second.get(url).expect(404);
  await second.patch(url).send({ name: 'Stolen' }).expect(404);
  expect((await second.get('/api/shops')).body.shops).toEqual([]);
  await request(app).get(url).expect(401);
  await request(app).patch(url).send({ name: 'Stolen' }).expect(401);
  expect((await Shop.findOne())!.name).toBe('Momo Corner');
});

test('a double tap creates only one shop', async () => {
  const client = await ownerClient(app, '9811111111');
  const results = await Promise.all([1, 2, 3].map(() => client.post('/api/shops').send(shopInput)));
  expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  expect(await Shop.count()).toBe(1);
});

test.each([
  ['name', '  '],
  ['phone', '12345'],
  ['rewardText', ''],
  ['visitsRequired', 1],
  ['visitsRequired', 31],
  ['visitsRequired', 2.5],
  ['visitGapMinutes', 0],
  ['visitGapMinutes', 1441],
  ['visitGapMinutes', 12.5],
  ['mapsUrl', 'javascript:alert(1)'],
  ['mapsUrl', 'maps'],
  ['logoUrl', 'https://evil.example/x.png'],
  ['logoUrl', '/api/uploads/../../.env'],
])('rejects %s = %j', async (field, value) => {
  const client = await ownerClient(app, '9811111111');
  const res = await client.post('/api/shops').send({ ...shopInput, [field]: value }).expect(400);
  expect(Object.keys(res.body.error.fields)).toEqual([field]);
});

test('logo upload: real images only, owner only, then usable on the shop', async () => {
  const client = await ownerClient(app, '9811111111');
  const upload = (data: Buffer, as = client) =>
    as.post('/api/uploads').set('Content-Type', 'image/png').send(data);

  const { url } = (await upload(png).expect(201)).body;
  const image = await request(app).get(url).expect(200);
  expect(image.headers['content-type']).toBe('image/png');
  expect(image.headers['x-content-type-options']).toBe('nosniff');
  await client.post('/api/shops').send({ ...shopInput, logoUrl: url }).expect(201);

  await upload(Buffer.from('<svg onload="alert(1)"/>')).expect(400);
  await upload(Buffer.alloc(3 * 1024 * 1024)).expect(413);
  await request(app).post('/api/uploads').set('Content-Type', 'image/png').send(png).expect(401);
});
