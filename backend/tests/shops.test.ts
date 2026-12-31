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

// The start of a JPEG file is enough: the server checks the first bytes only.
const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);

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

test.each([
  ['instagram', ' @Momo.Shop_1 ', 'https://www.instagram.com/momo.shop_1/'],
  ['instagram', 'https://www.instagram.com/momoshop/?igsh=abc123', 'https://www.instagram.com/momoshop/'],
  ['facebook', 'momo.shop', 'https://www.facebook.com/momo.shop'],
  ['facebook', 'https://m.facebook.com/momoshop?mibextid=abc', 'https://www.facebook.com/momoshop'],
  ['facebook', 'https://www.facebook.com/profile.php?id=1000123&sk=about', 'https://www.facebook.com/profile.php?id=1000123'],
  ['facebook', 'https://www.facebook.com/share/1AbCdEf/', 'https://www.facebook.com/share/1AbCdEf/'],
  ['facebook', 'https://www.facebook.com/p/Momo-Shop-1000123/', 'https://www.facebook.com/p/Momo-Shop-1000123/'],
  ['youtube', '@MomoShop', 'https://www.youtube.com/@MomoShop'],
  ['youtube', 'https://youtube.com/@momoshop?si=abc', 'https://www.youtube.com/@momoshop'],
  ['youtube', 'youtube.com/channel/UCabc-123_x', 'https://www.youtube.com/channel/UCabc-123_x'],
  ['x', 'https://twitter.com/momoshop', 'https://x.com/momoshop'],
  ['website', 'momoshop.in', 'https://momoshop.in/'],
  ['website', 'https://www.threads.net/@momoshop', 'https://www.threads.net/@momoshop'],
])('%s "%s" is saved as a full link, and customers get it', async (platform, typed, saved) => {
  const client = await ownerClient(app, '9811111111');
  const { body } = await client
    .post('/api/shops')
    .send({ ...shopInput, socialLinks: { [platform]: typed } })
    .expect(201);
  expect(body.shop.socialLinks).toEqual({ [platform]: saved });
  const publicShop = async () => (await request(app).get(`/api/cards/${body.shop.id}`).expect(200)).body.shop;
  expect((await publicShop()).socialLinks).toEqual({ [platform]: saved });

  // The edit form sends back what was saved.
  const save = (socialLinks: object) =>
    client.patch(`/api/shops/${body.shop.id}`).send({ socialLinks }).expect(200);
  await save(body.shop.socialLinks);
  expect((await publicShop()).socialLinks).toEqual({ [platform]: saved });
  await save({});
  expect((await publicShop()).socialLinks).toEqual({});
});

test.each([
  ['instagram', 'momo..shop'],
  ['instagram', 'https://evil.example/momoshop'],
  ['instagram', 'https://instagram.com@evil.example/momoshop'],
  ['instagram', 'https://www.instagram.com/p/C1abc/'],
  ['instagram', 'instagram.com'],
  ['facebook', 'https://www.instagram.com/momoshop'],
  ['facebook', 'https://www.facebook.com/share/p/1AbCdEf/'],
  ['facebook', 'https://www.facebook.com/watch/?v=123'],
  ['youtube', 'https://www.youtube.com/watch?v=abc'],
  ['youtube', 'https://youtu.be/abc'],
  ['x', 'momo shop'],
  ['website', 'javascript:alert(1)'],
  ['website', 'momoshop'],
])('rejects the %s link "%s"', async (platform, typed) => {
  const client = await ownerClient(app, '9811111111');
  const res = await client
    .post('/api/shops')
    .send({ ...shopInput, socialLinks: { [platform]: typed } })
    .expect(400);
  expect(Object.keys(res.body.error.fields)).toEqual([`socialLinks.${platform}`]);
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

test('picture upload: JPEG, PNG and WebP only, owner only, then usable on the shop', async () => {
  const client = await ownerClient(app, '9811111111');
  const upload = (data: Buffer, as = client) =>
    as.post('/api/uploads').set('Content-Type', 'image/jpeg').send(data);

  const { url } = (await upload(jpg).expect(201)).body;
  expect(url).toMatch(/\.jpg$/);
  const image = await request(app).get(url).expect(200);
  expect(image.headers['content-type']).toBe('image/jpeg');
  expect(image.headers['x-content-type-options']).toBe('nosniff');
  // Pictures never change, so they keep a long cache; every other API answer is no-store.
  expect(image.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  await client.post('/api/shops').send({ ...shopInput, logoUrl: url }).expect(201);

  // Wall poster photos without a background.
  expect((await upload(png).expect(201)).body.url).toMatch(/\.png$/);
  const webp = Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 ', 'latin1');
  expect((await upload(webp).expect(201)).body.url).toMatch(/\.webp$/);
  await upload(Buffer.from('RIFF\x10\x00\x00\x00WAVEfmt ', 'latin1')).expect(400);
  await upload(Buffer.from('<svg onload="alert(1)"/>')).expect(400);
  await upload(Buffer.alloc(3 * 1024 * 1024)).expect(413);
  await request(app).post('/api/uploads').set('Content-Type', 'image/jpeg').send(jpg).expect(401);
});

test('reward pictures: saved on the shop; a replaced one is deleted unless still used', async () => {
  const client = await ownerClient(app, '9811111111');
  const upload = async (as = client) =>
    (await as.post('/api/uploads').set('Content-Type', 'image/jpeg').send(jpg).expect(201)).body.url as string;
  const [free, tea, newFree] = [await upload(), await upload(), await upload()];

  const { body } = await client
    .post('/api/shops')
    .send({ ...shopInput, visitsRequired: 10, rewardImageUrl: free, extraRewards: [{ visits: 5, text: 'Tea', imageUrl: tea }] })
    .expect(201);
  expect(body.shop).toMatchObject({ rewardImageUrl: free, extraRewards: [{ visits: 5, text: 'Tea', imageUrl: tea }] });
  const shopUrl = `/api/shops/${body.shop.id}`;

  // Another shop shows the same gift picture: it must stay when the first shop drops it.
  const other = await ownerClient(app, '9822222222');
  await other.post('/api/shops').send({ ...shopInput, visitsRequired: 10, extraRewards: [{ visits: 3, text: 'Tea', imageUrl: tea }] }).expect(201);

  await client.patch(shopUrl).send({ rewardImageUrl: newFree, extraRewards: [{ visits: 5, text: 'Tea', imageUrl: null }] }).expect(200);
  await request(app).get(free).expect(404);
  await request(app).get(tea).expect(200);
  await request(app).get(newFree).expect(200);

  await client.patch(shopUrl).send({ rewardImageUrl: 'https://evil.example/x.jpg' }).expect(400);
});

test('owner saves own words and a photo on the wall poster', async () => {
  const client = await ownerClient(app, '9811111111');
  const { body } = await client.post('/api/shops').send(shopInput).expect(201);
  expect(body.shop.poster).toBeNull();
  const url = `/api/shops/${body.shop.id}`;
  const upload = async (): Promise<string> =>
    (await client.post('/api/uploads').set('Content-Type', 'image/jpeg').send(jpg).expect(201)).body.url;

  const first = await upload();
  const poster = { texts: { offerTop: ' Visit 5 times ', about: '' }, photoUrl: first, photoX: 20, photoSize: 150 };
  const saved = await client.patch(url).send({ poster }).expect(200);
  // An empty text stays (it hides the text); the others are ready-made, so they are not saved.
  expect(saved.body.shop.poster).toEqual({
    design: 'classic',
    texts: { offerTop: 'Visit 5 times', about: '' },
    photoUrl: first,
    photoX: 20,
    photoSize: 150,
  });

  const bold = await client.patch(url).send({ poster: { ...poster, design: 'bold' } }).expect(200);
  expect(bold.body.shop.poster).toMatchObject({ design: 'bold', photoUrl: first });

  for (const [design, texts] of [
    ['bite', { biteSide: 'Momo' }],
    ['stripe', { stripeMain: 'Hungry' }],
    ['royal', { royalTop: 'Come and get' }],
  ] as const) {
    const other = await client.patch(url).send({ poster: { ...poster, design, texts } }).expect(200);
    expect(other.body.shop.poster).toMatchObject({ design, texts });
  }

  // Other changes to the shop leave the poster and its photo alone.
  const renamed = await client.patch(url).send({ name: 'New' }).expect(200);
  expect(renamed.body.shop.poster.photoUrl).toBe(first);
  await request(app).get(first).expect(200);

  // A new photo deletes the old one, and so does going back to the ready-made poster.
  const second = await upload();
  await client.patch(url).send({ poster: { ...poster, photoUrl: second } }).expect(200);
  await request(app).get(first).expect(404);
  const reset = await client.patch(url).send({ poster: null }).expect(200);
  expect(reset.body.shop.poster).toBeNull();
  await request(app).get(second).expect(404);

  for (const wrong of [
    { ...poster, photoUrl: 'https://example.com/a.jpg' },
    { ...poster, photoUrl: null, design: 'other' },
    { ...poster, photoUrl: null, photoX: 101 },
    { ...poster, photoUrl: null, photoSize: 301 },
    { ...poster, photoUrl: null, texts: { offerFree: 'x'.repeat(13) } },
  ]) {
    await client.patch(url).send({ poster: wrong }).expect(400);
  }

  const other = await ownerClient(app, '9822222222');
  await other.patch(url).send({ poster: null }).expect(404);
});
