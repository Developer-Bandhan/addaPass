import type { Agent } from 'supertest';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { CounterDevice } from '../src/modules/counter/counter-device.model';
import { createQrToken, isQrTokenValid } from '../src/modules/counter/qr-token.service';
import { Shop } from '../src/modules/shops/shop.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

describe('QR token', () => {
  const shop = { id: 'shop-a', qrSecret: 'secret-a' };
  const start = 1_800_000_000_000; // the first moment of a 30-second window
  const { token, refreshInMs } = createQrToken(shop, start);

  test('stays the same inside 30 seconds, then changes', () => {
    expect(refreshInMs).toBe(30_000);
    expect(createQrToken(shop, start + 29_999).refreshInMs).toBe(1);
    const next = createQrToken(shop, start + 30_000).token;
    expect(next.split('.')[0]).not.toBe(token.split('.')[0]);
  });

  test('every call gives a different token, and the earlier one still works', () => {
    const second = createQrToken(shop, start).token;
    expect(second).not.toBe(token);
    expect(isQrTokenValid(shop, second, start)).toBe(true);
    expect(isQrTokenValid(shop, token, start)).toBe(true);
  });

  test('works in the current and previous window only', () => {
    expect(isQrTokenValid(shop, token, start)).toBe(true);
    expect(isQrTokenValid(shop, token, start + 59_999)).toBe(true);
    expect(isQrTokenValid(shop, token, start + 60_000)).toBe(false);
    expect(isQrTokenValid(shop, token, start - 1)).toBe(false); // from the future
  });

  test('tampered, foreign and junk tokens fail', () => {
    const [window, nonce, signature] = token.split('.');
    const later = start + 120_000;
    expect(isQrTokenValid(shop, `${Number(window) + 4}.${nonce}.${signature}`, later)).toBe(false);
    expect(isQrTokenValid(shop, `${window}.AAAA.${signature}`, start)).toBe(false);
    expect(isQrTokenValid(shop, `${window}.${signature}`, start)).toBe(false);
    expect(isQrTokenValid({ ...shop, id: 'shop-b' }, token, start)).toBe(false);
    expect(isQrTokenValid({ ...shop, qrSecret: 'new' }, token, start)).toBe(false);
    for (const junk of ['', '.', window!, `${token}x`, `${token}.x`]) {
      expect(isQrTokenValid(shop, junk, start)).toBe(false);
    }
  });
});

describe('counter mode', () => {
  const app = createApp();
  beforeEach(clearDatabase);
  afterAll(() => sequelize.close());

  async function ownerWithShop(phone = '9811111111') {
    const client = await ownerClient(app, phone);
    const { body } = await client.post('/api/shops').send(shopInput).expect(201);
    return { client, url: `/api/shops/${body.shop.id}/counter-devices`, shopId: body.shop.id };
  }

  const start = (client: Agent, url: string, name = 'Counter phone') =>
    client.post(url).send({ name });

  const loginAgain = (client: Agent, phone = '9811111111') =>
    client.post('/api/owners/login').send({ phone, code: '1234' }).expect(200);

  test('a started device gets valid QRs, also after the owner logs out', async () => {
    const { client, url, shopId } = await ownerWithShop();
    await start(client, url).expect(201);

    const res = await client.get('/api/counter/qr').expect(200);
    expect(res.body.shop).toEqual({
      name: 'Momo Corner',
      logoUrl: null,
      rewardText: '1 Plate Momo',
      visitsRequired: 5,
      rewardDays: null,
    });
    expect(res.body.refreshInMs).toBeGreaterThan(0);
    expect(res.body.refreshInMs).toBeLessThanOrEqual(30_000);

    const qr = new URL(res.body.path, 'http://x');
    const shop = (await Shop.findByPk(shopId))!;
    expect(qr.pathname).toBe(`/v/${shopId}`);
    expect(isQrTokenValid(shop, qr.searchParams.get('t')!)).toBe(true);
    expect(res.text).not.toContain(shop.qrSecret);

    await client.get('/api/owners/me').expect(200); // starting does not log the owner out
    await client.post('/api/owners/logout').expect(200);
    await client.get('/api/counter/qr').expect(200);
    await client.get(url).expect(401);
  });

  test('a device without a counter token gets no QR', async () => {
    await request(app).get('/api/counter/qr').expect(401);
    const { client } = await ownerWithShop();
    await client.get('/api/counter/qr').expect(401); // being the owner is not enough
  });

  test('a revoked device stops getting QRs', async () => {
    const { client: counter, url } = await ownerWithShop();
    await start(counter, url).expect(201);
    const owner = request.agent(app);
    await loginAgain(owner);

    const { body } = await owner.get(url).expect(200);
    expect(body.devices).toMatchObject([{ name: 'Counter phone', isOnline: true }]);
    const revokeUrl = `${url}/${body.devices[0].id}/revoke`;
    await owner.post(revokeUrl).expect(200);

    expect((await counter.get('/api/counter/qr').expect(401)).body.error.code).toBe('COUNTER_OFF');
    expect((await owner.get(url)).body.devices).toEqual([]);
    await owner.post(revokeUrl).expect(404);
  });

  test('starting again on the same device replaces the old entry', async () => {
    const { client, url } = await ownerWithShop();
    await start(client, url).expect(201);
    await start(client, url, 'New name').expect(201);
    expect((await client.get(url)).body.devices).toMatchObject([{ name: 'New name' }]);
    await client.get('/api/counter/qr').expect(200);
  });

  test('a silent device is shown as not online', async () => {
    const { client, url } = await ownerWithShop();
    await start(client, url).expect(201);
    await CounterDevice.update({ lastSeenAt: new Date(Date.now() - 5 * 60_000) }, { where: {} });
    expect((await client.get(url)).body.devices[0].isOnline).toBe(false);
  });

  test("another owner cannot start, list or revoke this shop's devices", async () => {
    const first = await ownerWithShop('9811111111');
    const second = await ownerWithShop('9822222222');
    await start(first.client, first.url).expect(201);
    const device = (await CounterDevice.findOne())!;

    await start(second.client, first.url).expect(404);
    await second.client.get(first.url).expect(404);
    await second.client.post(`${first.url}/${device.id}/revoke`).expect(404);
    // Own shop in the URL, but the other shop's device
    await second.client.post(`${second.url}/${device.id}/revoke`).expect(404);
    await first.client.get('/api/counter/qr').expect(200);
  });
});
