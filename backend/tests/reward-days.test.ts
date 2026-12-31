import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { Customer } from '../src/modules/customers/customer.model';
import { Shop } from '../src/modules/shops/shop.model';
import { VisitRequest } from '../src/modules/visit-requests/visit-request.model';
import { acceptRequest } from '../src/modules/visit-requests/visit-request.service';
import { cardEnd, expireCards } from '../src/modules/visits/card-expiry.service';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
type Owner = Awaited<ReturnType<typeof ownerClient>>;
let owner: Owner;
let shop: Shop;
let customerId: string;
let cookie: string;

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  const { body } = await owner.post('/api/shops').send({ ...shopInput, visitsRequired: 5, rewardDays: 30 }).expect(201);
  expect(body.shop.rewardDays).toBe(30);
  shop = (await Shop.findByPk(body.shop.id))!;
  customerId = (await Customer.create({ phone: '9000000001', name: 'Rahul' })).id;
  cookie = `vc_customer=${await createDevice(customerId, null)}`;
});
afterAll(() => sequelize.close());

const member = (values: Partial<Membership>) =>
  Membership.create({ shopId: shop.id, customerId, lastVisitAt: new Date(0), ...values } as never);
const card = () => Membership.findOne({ rejectOnEmpty: true });
const send = (url: string) =>
  request(app).post(url).set('Cookie', cookie).send({ shopId: shop.id, token: createQrToken(shop, Date.now()).token });
const edit = (change: object) => owner.patch(`/api/shops/${shop.id}`).send(change);

describe('the owner sets it', () => {
  test.each([0, 366, 1.5, '30'])('refuses %j', async (rewardDays) => {
    await edit({ rewardDays }).expect(400);
  });

  test('no limit is the ready-made choice, and can be chosen again', async () => {
    expect((await edit({ rewardDays: null }).expect(200)).body.shop.rewardDays).toBeNull();
    await member({ currentCount: 3, cardStartedAt: daysAgo(400) });
    await expireCards();
    expect((await send('/api/visits/scan').expect(200)).body.card).toMatchObject({ count: 4, lastDay: null });
  });

  test('a new limit gives started cards all the days from today', async () => {
    await member({ currentCount: 3 }); // a card from before this feature
    await edit({ rewardDays: 10 }).expect(200);
    await expireCards();
    expect((await card()).currentCount).toBe(3);
    // Saving other things does not give more days.
    await shop.update({ rewardDaysFrom: daysAgo(12) });
    await edit({ rewardDays: 10, name: 'New name' }).expect(200);
    await expireCards();
    expect((await card()).currentCount).toBe(0);
  });
});

test('the last day counts in full, in India', async () => {
  // 1 January 2027, 11 pm in India. 30 days: up to the end of 31 January.
  const row = await member({ currentCount: 1, cardStartedAt: new Date('2027-01-01T17:30:00Z') });
  expect(cardEnd(shop, row)).toEqual(new Date('2027-01-31T18:30:00Z'));
  const [[sql]] = (await sequelize.query(
    `SELECT ((date_trunc('day', m.card_started_at AT TIME ZONE 'Asia/Kolkata') + 31 * interval '1 day') AT TIME ZONE 'Asia/Kolkata') AS e FROM memberships m`,
  )) as unknown as [[{ e: Date }]];
  expect(sql.e).toEqual(cardEnd(shop, row));
});

describe('a card that runs out', () => {
  test('starts with the first visit and tells the last day', async () => {
    await member({});
    const { body } = await send('/api/visits/scan').expect(200);
    expect(body.card).toMatchObject({ count: 1, hasExpired: false });
    const left = (new Date(body.card.lastDay).getTime() - Date.now()) / 86_400_000;
    expect(left).toBeGreaterThan(29.9);
    expect(left).toBeLessThan(31);
  });

  test('30 days are fine, after that the next visit is number 1', async () => {
    const row = await member({ currentCount: 3, totalVisits: 3, cardStartedAt: daysAgo(30) });
    expect((await send('/api/visits/scan').expect(200)).body.card.count).toBe(4);
    await row.reload();
    await row.update({ lastVisitAt: new Date(0), cardStartedAt: daysAgo(31) });
    expect((await send('/api/visits/scan').expect(200)).body.card).toMatchObject({ count: 1, totalVisits: 5, hasExpired: true });
  });

  test('is emptied by itself, only when it is over', async () => {
    const row = await member({ currentCount: 3, cardStartedAt: daysAgo(30) });
    await expireCards();
    expect((await card()).currentCount).toBe(3);
    await row.update({ cardStartedAt: daysAgo(31) });
    await expireCards();
    expect(await card()).toMatchObject({ currentCount: 0, cardStartedAt: null });
    const { body } = await request(app).get('/api/cards').set('Cookie', cookie).expect(200);
    expect(body.cards[0]).toMatchObject({ count: 0, hasExpired: true, lastDay: null });
  });

  test('a full card keeps its free item, and the next card starts new', async () => {
    await member({ currentCount: 5, cardStartedAt: daysAgo(90) });
    await expireCards();
    await send('/api/redemptions').expect(200);
    expect(await card()).toMatchObject({ currentCount: 0, cardStartedAt: null, cardExpiredAt: null });
  });

  test('a smaller gift that was reached is kept, but no visit is added before it is taken', async () => {
    await edit({ extraRewards: [{ visits: 2, text: 'Tea' }] }).expect(200);
    await member({ currentCount: 3, cardStartedAt: daysAgo(90) });
    await expireCards();
    expect((await send('/api/visits/scan').expect(200)).body.card).toMatchObject({ count: 3, isRewardReady: true });
    expect((await send('/api/redemptions').expect(200)).body.redemption.rewardText).toBe('Tea');
    expect(await card()).toMatchObject({ currentCount: 0, lastRewardVisits: 0 });
  });

  test('a visit sent in time counts when the shop accepts it late', async () => {
    await member({ currentCount: 3, cardStartedAt: daysAgo(35) });
    const waiting = await VisitRequest.create({ shopId: shop.id, customerId, createdAt: daysAgo(10) });
    await expireCards();
    await acceptRequest(shop, waiting.id);
    expect((await card()).currentCount).toBe(4);
    await expireCards();
    expect((await card()).currentCount).toBe(0);
  });

  test('a visit added by the owner starts a card, and taking it away empties it', async () => {
    await member({});
    const change = (delta: number) =>
      owner.post(`/api/shops/${shop.id}/dashboard/customers/${customerId}/adjust`).send({ delta, reason: 'Test' });
    expect((await change(1)).status).toBe(200);
    expect((await card()).cardStartedAt).not.toBeNull();
    await change(-1).expect(200);
    expect((await card()).cardStartedAt).toBeNull();
  });
});
