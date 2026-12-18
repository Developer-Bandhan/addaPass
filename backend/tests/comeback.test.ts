import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { queueComebacks } from '../src/modules/notifications/comeback.service';
import { Notification } from '../src/modules/notifications/notification.model';
import { sendPush } from '../src/modules/notifications/push-client';
import { sendWaiting } from '../src/modules/notifications/sender.service';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

vi.mock('../src/modules/notifications/push-client', () => ({ sendPush: vi.fn() }));
const push = vi.mocked(sendPush);

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY);
const keys = { p256dh: 'B'.repeat(87), auth: 'A'.repeat(22) };

let owner: Awaited<ReturnType<typeof ownerClient>>;
let shop: Shop;
let url: string;
let nextPhone = 9100000000;

beforeEach(async () => {
  await clearDatabase();
  push.mockReset().mockResolvedValue('sent');
  owner = await ownerClient(app, '9822222222');
  await owner.post('/api/shops').send(shopInput).expect(201);
  shop = (await Shop.findOne())!;
  url = `/api/shops/${shop.id}/notifications/comeback`;
});
afterAll(() => sequelize.close());

/** A member who was last here `away` days ago. */
async function member(away: number, { push: hasPush = true, values = {} } = {}) {
  const record = await Customer.create({ phone: String(nextPhone++), name: 'C' });
  const membership = await Membership.create({
    shopId: shop.id,
    customerId: record.id,
    lastVisitAt: daysAgo(away),
    joinedAt: daysAgo(away + 1),
    ...values,
  });
  const endpoint = `https://fcm.googleapis.com/fcm/send/${record.id}`;
  if (hasPush) {
    const cookie = `vc_customer=${await createDevice(record.id, null)}`;
    await request(app).post('/api/push').set('Cookie', cookie).send({ endpoint, keys }).expect(200);
  }
  return { membership, endpoint };
}

const settings = { days: 14, title: 'We miss you', body: 'Come back for momo.' };
const sentTo = () => push.mock.calls.map(([target]) => target.endpoint).sort();

describe('setting', () => {
  test('off at first, with ready-made text', async () => {
    const res = await owner.get(url).expect(200);
    expect(res.body.comeback).toEqual({
      days: null,
      title: 'We miss you! 👋',
      body: "It's been a while. Come back to Momo Corner soon, your card is waiting.",
    });
    expect(res.body.away).toEqual({ 7: 0, 14: 0, 21: 0, 30: 0 });
  });

  test('the owner saves it, and sees how many are away now', async () => {
    await member(20);
    await member(10);
    await owner.put(url).send(settings).expect(200);
    const res = await owner.get(url).expect(200);
    expect(res.body.comeback).toEqual(settings);
    expect(res.body.away).toEqual({ 7: 2, 14: 1, 21: 0, 30: 0 });
  });

  test('only the given day choices, and only for the own shop', async () => {
    await owner.put(url).send({ ...settings, days: 10 }).expect(400);
    await owner.put(url).send({ ...settings, title: '' }).expect(400);
    const other = await ownerClient(app, '9833333333');
    await other.put(url).send(settings).expect(404);
    await request(app).get(url).expect(401);
  });
});

describe('sending', () => {
  test('once to each customer away that long, with notifications on', async () => {
    const away = await member(20);
    const muted = await member(20, { values: { notificationsOff: true } });
    await member(20, { push: false });
    await member(5);
    await owner.put(url).send(settings).expect(200);

    expect(await queueComebacks()).toBe(1);
    const alert = (await Notification.findOne())!;
    expect(alert).toMatchObject({ audience: 'comeback', isAutomatic: true, title: 'We miss you' });
    await sendWaiting();
    expect(sentTo()).toEqual([away.endpoint]);
    expect(sentTo()).not.toContain(muted.endpoint);

    // Not again for the same absence.
    expect(await queueComebacks()).toBe(0);
    expect(await Notification.count()).toBe(1);
  });

  test('again after a new visit and a new long absence', async () => {
    const { membership } = await member(20);
    await owner.put(url).send(settings).expect(200);
    expect(await queueComebacks()).toBe(1);

    // Came back 16 days ago, after the alert, and was away again since.
    await membership.update({ comebackSentAt: daysAgo(30), lastVisitAt: daysAgo(16) });
    expect(await queueComebacks()).toBe(1);
    expect(await Notification.count()).toBe(2);
  });

  test('nothing when off, or when the admin stopped the shop offers', async () => {
    await member(20);
    expect(await queueComebacks()).toBe(0);
    await owner.put(url).send(settings).expect(200);
    await shop.update({ offersStopped: true });
    expect(await queueComebacks()).toBe(0);
  });

  test('not counted as an offer, and shown apart in the history', async () => {
    await member(20);
    await owner.put(url).send(settings).expect(200);
    await queueComebacks();
    await sendWaiting();
    const quota = await owner.get(`/api/shops/${shop.id}/notifications/quota`).expect(200);
    expect(quota.body.quota.usedMonth).toBe(0);
    const history = await owner.get(`/api/shops/${shop.id}/notifications`).expect(200);
    expect(history.body.comeback).toEqual({ sent: 1, opened: 0, visits: 0 });
    expect(history.body.automatic).toEqual({ sent: 0, opened: 0, visits: 0 });
    expect(history.body.offers).toEqual([]);
  });
});
