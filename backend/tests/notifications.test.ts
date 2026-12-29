import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { NotificationOpen } from '../src/modules/notifications/notification-open.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { sendPush } from '../src/modules/notifications/push-client';
import { PushSubscription } from '../src/modules/notifications/push-subscription.model';
import { sendWaiting } from '../src/modules/notifications/sender.service';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { Visit } from '../src/modules/visits/visit.model';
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

beforeEach(async () => {
  await clearDatabase();
  push.mockReset().mockResolvedValue('sent');
  owner = await ownerClient(app, '9811111111');
  await owner.post('/api/shops').send(shopInput).expect(201);
  shop = (await Shop.findOne())!;
  url = `/api/shops/${shop.id}/notifications`;
});
afterAll(() => sequelize.close());

let nextPhone = 9000000000;

/** A customer with notifications on. `at: null` makes someone who is not a member. */
async function customer(values: Partial<Membership> = {}, at: Shop | null = shop) {
  const record = await Customer.create({ phone: String(nextPhone++), name: 'C' });
  if (at) {
    await Membership.create({
      shopId: at.id,
      customerId: record.id,
      lastVisitAt: daysAgo(1),
      ...values,
    });
  }
  const cookie = `vc_customer=${await createDevice(record.id, null)}`;
  const endpoint = `https://fcm.googleapis.com/fcm/send/${record.id}`;
  const post = (path: string, body: object = {}) =>
    request(app).post(path).set('Cookie', cookie).send(body);
  await post('/api/push', { endpoint, keys }).expect(200);
  return {
    id: record.id,
    endpoint,
    post,
    get: (path: string) => request(app).get(path).set('Cookie', cookie),
    del: (path: string) => request(app).delete(path).set('Cookie', cookie),
    mute: (on: boolean, shopId = shop.id) =>
      request(app).put(`/api/cards/${shopId}/notifications`).set('Cookie', cookie).send({ on }),
    isOn: async () => (await request(app).get('/api/push').set('Cookie', cookie)).body.isOn,
    scan: () =>
      post('/api/visits/scan', { shopId: shop.id, token: createQrToken(shop).token }).expect(200),
  };
}

const offer = { title: 'Today only', body: '20% off', audience: 'all' };
const send = (extra: object = {}) => owner.post(url).send({ ...offer, ...extra });
const sentTo = () => push.mock.calls.map(([target]) => target.endpoint).sort();

describe('subscriptions', () => {
  test('a device keeps only its newest subscription', async () => {
    const c = await customer();
    for (let i = 0; i < 5; i++) {
      await c.post('/api/push', { endpoint: `https://fcm.googleapis.com/fcm/send/new-${i}`, keys }).expect(200);
    }
    const left = await PushSubscription.findAll();
    expect(left.map((p) => p.endpoint)).toEqual(['https://fcm.googleapis.com/fcm/send/new-4']);
  });

  test('on, off, on again', async () => {
    const c = await customer();
    expect(await c.isOn()).toBe(true);
    await c.post('/api/push/off').expect(200);
    expect(await c.isOn()).toBe(false);
    await c.post('/api/push', { endpoint: c.endpoint, keys }).expect(200);
    expect(await c.isOn()).toBe(true);
    expect(await PushSubscription.count()).toBe(1);
  });

  test('a browser used by a new customer stops getting messages for the old one', async () => {
    const first = await customer();
    const second = await customer();
    await second.post('/api/push', { endpoint: first.endpoint, keys }).expect(200);
    expect(await first.isOn()).toBe(false);
  });

  test.each([
    'http://fcm.googleapis.com/x',
    'https://127.0.0.1/x',
    'https://evil.com/fcm.googleapis.com/',
    'https://evilgoogleapis.com/x',
    'https://fcm.googleapis.com@evil.com/x',
  ])('refuses the address %s', async (endpoint) => {
    const c = await customer();
    await c.post('/api/push', { endpoint, keys }).expect(400);
  });

  test('needs a login', async () => {
    await request(app).get('/api/push').expect(401);
    await request(app).post('/api/push').send({}).expect(401);
  });
});

describe('muting one shop', () => {
  test('a muted shop sends nothing, other shops still do', async () => {
    const other = await Shop.create({ ...shopInput, ownerId: shop.ownerId, name: 'Tea', qrSecret: 'x'.repeat(43) });
    const c = await customer({ currentCount: 3 });
    await Membership.create({ shopId: other.id, customerId: c.id, lastVisitAt: daysAgo(1) });

    expect((await c.mute(false).expect(200)).body).toEqual({ on: false });
    expect((await owner.get(`${url}/audience?audience=all`)).body).toEqual({ members: 1, reachable: 0 });
    await c.scan(); // one visit away: no alert from a muted shop
    expect(await Notification.count()).toBe(0);
    const { cards } = (await c.get('/api/cards')).body;
    const byShop = Object.fromEntries(cards.map((x: { shop: { id: string }; notificationsOn: boolean }) => [x.shop.id, x.notificationsOn]));
    expect(byShop).toEqual({ [shop.id]: false, [other.id]: true });

    await c.mute(true).expect(200);
    expect((await owner.get(`${url}/audience?audience=all`)).body.reachable).toBe(1);
  });

  test('only for a member', async () => {
    const c = await customer({}, null);
    expect((await c.mute(false).expect(404)).body.error.code).toBe('NOT_A_MEMBER');
  });
});

describe('sending an offer', () => {
  test('returns at once, then reaches all members and nobody else', async () => {
    const a = await customer();
    const b = await customer();
    await customer({}, null); // not a member
    const off = await customer();
    await off.post('/api/push/off');

    await send().expect(202);
    expect(push).not.toHaveBeenCalled();

    await sendWaiting();
    expect(sentTo()).toEqual([a.endpoint, b.endpoint].sort());
    const record = (await Notification.findOne())!;
    expect(record).toMatchObject({ status: 'sent', sentCount: 2, isAutomatic: false });
    expect(push.mock.calls[0]![1]).toEqual({
      title: 'Momo Corner',
      body: 'Today only\n20% off',
      icon: null,
      image: null,
      url: `/c/offer/${record.id}`,
      tag: record.id,
    });

    await sendWaiting();
    expect(push).toHaveBeenCalledTimes(2); // not sent again
  });

  test('audience: not visited in X days', async () => {
    await customer({ lastVisitAt: daysAgo(14) });
    const old = await customer({ lastVisitAt: daysAgo(16) });
    const never = await customer({ lastVisitAt: null, joinedAt: daysAgo(40) });
    const count = await owner.get(`${url}/audience?audience=inactive`).expect(200);
    expect(count.body).toEqual({ members: 2, reachable: 2 });
    await send({ audience: 'inactive', days: 15 }).expect(202);
    await sendWaiting();
    expect(sentTo()).toEqual([old.endpoint, never.endpoint].sort());
  });

  test('audience: one visit away from the reward', async () => {
    await customer({ currentCount: 3 });
    const near = await customer({ currentCount: 4 });
    await customer({ currentCount: 5 });
    await send({ audience: 'one_away' }).expect(202);
    await sendWaiting();
    expect(sentTo()).toEqual([near.endpoint]);
  });

  test('one a day: the next one waits until midnight in India', async () => {
    await customer();
    const quota = (await send().expect(202)).body.quota;
    expect(quota).toMatchObject({ usedMonth: 1, usedToday: 1, perMonth: 8, perDay: 1, canSend: false });
    const next = new Date(quota.nextAt);
    // Midnight in India is 18:30 UTC.
    expect([next.getUTCHours(), next.getUTCMinutes()]).toEqual([18, 30]);
    expect(next.getTime() - Date.now()).toBeLessThanOrEqual(DAY);
    const refused = await send().expect(429);
    expect(refused.body.error).toMatchObject({ code: 'OFFER_LIMIT', message: 'You can send 1 offer a day.' });

    await sequelize.query(`UPDATE notifications SET created_at = now() - interval '2 days'`);
    await send().expect(202);
  });

  test('8 in 30 days: the next one waits until the oldest is 30 days old', async () => {
    await customer();
    for (let i = 0; i < 8; i++) await Notification.create({ shopId: shop.id, title: 't', body: 'b', audience: 'all', status: 'sent', createdAt: daysAgo(29 - i) });
    const quota = (await owner.get(`${url}/quota`)).body.quota;
    expect(quota).toMatchObject({ usedMonth: 8, usedToday: 0, canSend: false });
    expect((Date.parse(quota.nextAt) - Date.now()) / DAY).toBeCloseTo(1, 2);
    expect((await send().expect(429)).body.error.message).toBe('You can send 8 offers in 30 days.');
  });

  test('offers sent at the same moment cannot pass the limit', async () => {
    await customer();
    const results = await Promise.all(Array.from({ length: 6 }, () => send()));
    expect(results.filter((r) => r.status === 202)).toHaveLength(1);
  });

  test('extra offers from the admin are used after the limit, and do not count', async () => {
    await customer();
    await shop.update({ extraOffers: 2 });
    await send().expect(202);
    const quota = (await send().expect(202)).body.quota;
    expect(quota).toMatchObject({ usedMonth: 1, usedToday: 1, extra: 1, canSend: true });
    expect(await Notification.count({ where: { isExtra: true } })).toBe(1);
    await send().expect(202);
    expect((await send().expect(429)).body.error.code).toBe('OFFER_LIMIT');
  });

  test("a shop's own limits replace the ones for all shops", async () => {
    await customer();
    await shop.update({ offersPerDay: 2, offersPerMonth: 3 });
    await send().expect(202);
    expect((await send().expect(202)).body.quota).toMatchObject({ perDay: 2, perMonth: 3, canSend: false });
  });

  test('a shop whose offers the admin stopped cannot send, even with extra offers', async () => {
    await customer();
    await shop.update({ offersStopped: true, extraOffers: 5 });
    expect((await owner.get(`${url}/quota`)).body.quota).toMatchObject({ stopped: true, canSend: false, nextAt: null });
    expect((await send().expect(403)).body.error.code).toBe('OFFERS_STOPPED');
  });

  test('automatic alerts do not use up the limit', async () => {
    const c = await customer({ currentCount: 3 });
    await c.scan();
    expect(await Notification.count({ where: { isAutomatic: true } })).toBe(1);
    expect((await owner.get(`${url}/quota`)).body.quota).toMatchObject({ usedMonth: 0, canSend: true });
  });

  test('an offer that nobody can receive is refused and does not use the limit', async () => {
    expect((await send().expect(400)).body.error.code).toBe('NO_RECEIVERS');
    expect((await owner.get(`${url}/quota`)).body.quota).toMatchObject({ usedMonth: 0, canSend: true });
  });

  test.each([
    { title: ' ' },
    { body: 'x'.repeat(201) },
    { audience: 'member' },
    { audience: 'inactive', days: 0 },
    { imageUrl: 'https://evil.example/x.png' },
  ])('rejects %j', async (extra) => {
    await customer();
    await send(extra).expect(400);
  });

  test("another owner cannot use this shop's notifications", async () => {
    await customer();
    const other = await ownerClient(app, '9822222222');
    await other.post(url).send(offer).expect(404);
    await other.get(`${url}/quota`).expect(404);
    await other.get(`${url}/audience?audience=all`).expect(404);
  });
});

describe('background sender', () => {
  test('removes subscriptions that no longer exist, keeps ones that failed once', async () => {
    const gone = await customer();
    const broken = await customer();
    push.mockImplementation(async ({ endpoint }) =>
      endpoint === gone.endpoint ? 'gone' : 'failed',
    );
    await send();
    await sendWaiting();
    const left = await PushSubscription.findAll();
    expect(left.map((s) => s.endpoint)).toEqual([broken.endpoint]);
    expect((await Notification.findOne())!).toMatchObject({ status: 'sent', sentCount: 0 });
  });

  test('works through many customers in batches and counts each once', async () => {
    for (let i = 0; i < 60; i++) await customer();
    await send();
    await sendWaiting();
    expect(new Set(sentTo()).size).toBe(60);
    expect(push).toHaveBeenCalledTimes(60);
    expect((await Notification.findOne())!.sentCount).toBe(60);
  });

  test('continues after a restart without starting over', async () => {
    const ids = [(await customer()).id, (await customer()).id, (await customer()).id].sort();
    await send();
    await Notification.update(
      { status: 'sending', cursorCustomerId: ids[1]!, sentCount: 2 },
      { where: {} },
    );
    await sendWaiting();
    expect(push).toHaveBeenCalledTimes(1);
    expect((await Notification.findOne())!).toMatchObject({ status: 'sent', sentCount: 3 });
  });
});

describe('automatic alerts', () => {
  const titles = async () => (await Notification.findAll()).map((n) => n.title);

  test('at two and one visits away and at a full card, to that customer only', async () => {
    const c = await customer({ currentCount: 1 });
    await customer({ currentCount: 1 });
    await c.scan(); // 2 of 5
    expect(await titles()).toEqual([]);

    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // 3 of 5
    expect(await titles()).toEqual(['Only 2 visits to go! ⭐']);
    await sendWaiting();
    expect(sentTo()).toEqual([c.endpoint]);

    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // 4 of 5
    expect(await titles()).toContain('Next visit FREE! 🎉');

    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // 5 of 5
    expect(await titles()).toContain('Your free item is ready! 🎁');

    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // already full
    expect(await titles()).toHaveLength(3);
  });

  test('the owner sees the ready-made alerts, and only for the own shop', async () => {
    const res = await owner.get(`${url}/reward-alerts`).expect(200);
    expect(res.body.alerts.two).toEqual({
      on: true,
      title: 'Only 2 visits to go! ⭐',
      body: 'Two more visits and you get {reward} free.',
    });
    expect(res.body.alerts.ready.on).toBe(true);
    const other = await ownerClient(app, '9844444444');
    await other.get(`${url}/reward-alerts`).expect(404);
  });

  test('the owner turns alerts off and writes own texts; ready stays on', async () => {
    const { body } = await owner.get(`${url}/reward-alerts`).expect(200);
    const alerts = {
      two: { ...body.alerts.two, on: false },
      one: { ...body.alerts.one, on: false },
      ready: { on: false, title: 'Free {reward}!', body: 'Your {reward} is waiting at the counter.' },
    };
    await owner.put(`${url}/reward-alerts`).send({ ...alerts, ready: { ...alerts.ready, title: '' } }).expect(400);
    const saved = await owner.put(`${url}/reward-alerts`).send(alerts).expect(200);
    expect(saved.body.alerts.ready.on).toBe(true);

    const c = await customer({ currentCount: 2 });
    await c.scan(); // 3 of 5: 2 away, turned off
    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // 4 of 5: 1 away, turned off
    expect(await titles()).toEqual([]);
    await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
    await c.scan(); // 5 of 5
    const [alert] = await Notification.findAll();
    expect(alert).toMatchObject({
      title: 'Free 1 Plate Momo!',
      body: 'Your 1 Plate Momo is waiting at the counter.',
    });
  });

  test('nothing is queued for a customer with notifications off', async () => {
    const c = await customer({ currentCount: 3 });
    await c.post('/api/push/off');
    await c.scan();
    expect(await Notification.count()).toBe(0);
  });
});

describe('opens and visits', () => {
  async function sentOffer() {
    await send().expect(202);
    return (await Notification.findOne({ order: [['createdAt', 'DESC']] }))!;
  }
  const openUrl = (n: Notification) => `/api/notifications/${n.id}/open`;

  test('an open is counted once and shows the offer with the card', async () => {
    const c = await customer({ currentCount: 2 });
    const n = await sentOffer();
    const res = await c.post(openUrl(n)).expect(200);
    expect(res.body).toMatchObject({ offer: { title: 'Today only' }, card: { count: 2 } });
    await c.post(openUrl(n)).expect(200);
    expect((await n.reload()).openedCount).toBe(1);
  });

  test("strangers cannot open a shop's offer, or someone else's alert", async () => {
    const c = await customer({ currentCount: 3 });
    const neighbour = await customer();
    const stranger = await customer({}, null);
    await stranger.post(openUrl(await sentOffer())).expect(404);
    await c.scan();
    const alert = (await Notification.findOne({ where: { isAutomatic: true } }))!;
    await neighbour.post(openUrl(alert)).expect(404);
    await c.post(openUrl(alert)).expect(200);
  });

  test('a visit within 48 hours of opening is linked; later or without opening is not', async () => {
    const c = await customer();
    const n = await sentOffer();
    const lastLink = async () => {
      await Membership.update({ lastVisitAt: daysAgo(1) }, { where: {} });
      await c.scan();
      return (await Visit.findOne({ order: [['createdAt', 'DESC']] }))!.notificationId;
    };
    expect(await lastLink()).toBeNull();
    await c.post(openUrl(n));
    expect(await lastLink()).toBe(n.id);
    await NotificationOpen.update({ openedAt: daysAgo(2.1) }, { where: {} });
    expect(await lastLink()).toBeNull();
  });
});

describe('offers stay in the app', () => {
  const inbox = async (c: Awaited<ReturnType<typeof customer>>) =>
    (await c.get('/api/notifications/offers').expect(200)).body.offers;

  test('a sent offer is in the list until opened, also with notifications off', async () => {
    const on = await customer();
    const off = await customer();
    await off.post('/api/push/off').expect(200);
    await send({ imageUrl: null }).expect(202);

    for (const c of [on, off]) {
      expect(await inbox(c)).toEqual([
        expect.objectContaining({ shopId: shop.id, title: 'Today only', body: '20% off', isNew: true }),
      ]);
    }
    const [item] = await inbox(on);
    await on.post(`/api/notifications/${item.id}/open`).expect(200);
    expect((await inbox(on))[0].isNew).toBe(false);
    expect((await inbox(off))[0].isNew).toBe(true);
  });

  test('only for the group it was sent to, not alerts or "We miss you"', async () => {
    const recent = await customer({ lastVisitAt: daysAgo(1) });
    const away = await customer({ lastVisitAt: daysAgo(40) });
    const stranger = await customer({}, null);

    await send({ audience: 'inactive', days: 15 }).expect(202);
    expect(await inbox(away)).toHaveLength(1);
    expect(await inbox(recent)).toEqual([]);
    expect(await inbox(stranger)).toEqual([]);

    // Automatic messages are for the phone only.
    await Notification.create({ shopId: shop.id, audience: 'member', customerId: recent.id, title: 'a', body: 'b', isAutomatic: true });
    await Notification.create({ shopId: shop.id, audience: 'comeback', audienceDays: 30, title: 'We miss you', body: 'b', isAutomatic: true });
    expect(await inbox(recent)).toEqual([]);
  });

  test('a muted shop is silent on the phone, but its offers are in the list', async () => {
    const on = await customer();
    const muted = await customer();
    await send({ title: 'Before' }).expect(202);
    await sendWaiting();
    await Notification.update({ createdAt: daysAgo(2) }, { where: {} }); // one offer a day
    await muted.mute(false).expect(200);
    push.mockClear();

    await send({ title: 'After' }).expect(202);
    await sendWaiting();
    expect(sentTo()).toEqual([on.endpoint]);
    const offers = await inbox(muted);
    expect(offers.map((o: { title: string }) => o.title)).toEqual(['After', 'Before']);
    expect(offers.every((o: { isNew: boolean }) => o.isNew)).toBe(true);
  });

  test('a customer removes an offer from the own list only', async () => {
    const a = await customer();
    const b = await customer();
    await send().expect(202);
    const [item] = await inbox(a);
    const remove = () => a.del(`/api/notifications/offers/${item.id}`);
    await remove().expect(200);
    await remove().expect(200); // a second tap is fine
    expect(await inbox(a)).toEqual([]);
    expect(await inbox(b)).toHaveLength(1);
    await a.del('/api/notifications/offers/x').expect(400);
    await request(app).delete(`/api/notifications/offers/${item.id}`).expect(401);
    // The phone notification of it still opens.
    await a.post(`/api/notifications/${item.id}/open`).expect(200);
  });

  test('older than 30 days is gone; a new member does not get older offers', async () => {
    const c = await customer();
    await send().expect(202);
    await Notification.update({ createdAt: daysAgo(31) }, { where: {} });
    expect(await inbox(c)).toEqual([]);

    const late = await customer();
    await Notification.update({ createdAt: daysAgo(1) }, { where: {} });
    expect(await inbox(c)).toHaveLength(1);
    expect(await inbox(late)).toEqual([]);
  });

  test('needs a login', async () => {
    await request(app).get('/api/notifications/offers').expect(401);
  });
});
