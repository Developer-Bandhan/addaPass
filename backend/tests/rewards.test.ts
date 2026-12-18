import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { createQrToken } from '../src/modules/counter/qr-token.service';
import { createDevice } from '../src/modules/customers/customer-device.service';
import { CustomerDevice } from '../src/modules/customers/customer-device.model';
import { Customer } from '../src/modules/customers/customer.model';
import { Notification } from '../src/modules/notifications/notification.model';
import { PushSubscription } from '../src/modules/notifications/push-subscription.model';
import { Redemption } from '../src/modules/redemptions/redemption.model';
import { Shop } from '../src/modules/shops/shop.model';
import { Membership } from '../src/modules/visits/membership.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const GIFTS = [
  { visits: 10, text: '1 Plate Momo' },
  { visits: 5, text: '1 Tea' },
];
type Owner = Awaited<ReturnType<typeof ownerClient>>;
let owner: Owner;
let shop: Shop;

beforeEach(async () => {
  await clearDatabase();
  owner = await ownerClient(app, '9811111111');
  const { body } = await owner
    .post('/api/shops')
    .send({ ...shopInput, rewardText: 'Momo Combo', visitsRequired: 20, extraRewards: GIFTS })
    .expect(201);
  shop = (await Shop.findByPk(body.shop.id))!;
});
afterAll(() => sequelize.close());

async function member(currentCount: number) {
  const customer = await Customer.create({ phone: '9000000001', name: 'Rahul' });
  await Membership.create({ shopId: shop.id, customerId: customer.id, currentCount, lastVisitAt: new Date(0) });
  const cookie = `vc_customer=${await createDevice(customer.id, null)}`;
  const send = (url: string) =>
    request(app).post(url).set('Cookie', cookie).send({ shopId: shop.id, token: createQrToken(shop, Date.now()).token });
  return {
    customer,
    scan: () => send('/api/visits/scan'),
    redeem: () => send('/api/redemptions'),
    give: async () => {
      const { body } = await send('/api/redemptions').expect(200);
      await Redemption.update({ status: 'given', givenAt: new Date(), givenMode: 'scan' }, { where: { id: body.redemption.id } });
      return body.redemption.rewardText as string;
    },
  };
}

const card = () => Membership.findOne({ rejectOnEmpty: true });

describe('setting the gifts', () => {
  test('they are saved in order and sent with the shop', async () => {
    const { body } = await owner.get(`/api/shops/${shop.id}`).expect(200);
    expect(body.shop.extraRewards).toEqual([GIFTS[1], GIFTS[0]]);
  });

  test.each([
    [{ extraRewards: [{ visits: 20, text: 'Tea' }] }, 'WRONG_GIFTS'],
    [{ visitsRequired: 8 }, 'WRONG_GIFTS'],
    [{ extraRewards: [{ visits: 5, text: 'Tea' }, { visits: 5, text: 'Coffee' }] }, 'WRONG_GIFTS'],
    [{ extraRewards: [...Array(10).keys()].map((i) => ({ visits: i + 1, text: 'Tea' })) }, 'VALIDATION_ERROR'],
    [{ extraRewards: [{ visits: 3, text: ' ' }] }, 'VALIDATION_ERROR'],
  ])('refuses %j', async (change, code) => {
    const res = await owner.patch(`/api/shops/${shop.id}`).send(change).expect(400);
    expect(res.body.error.code).toBe(code);
  });

  test('the same reward every 5 visits, up to 30', async () => {
    const extraRewards = [5, 10, 15, 20, 25].map((visits) => ({ visits, text: '1 Plate Momo' }));
    await owner.patch(`/api/shops/${shop.id}`).send({ extraRewards, visitsRequired: 30, rewardText: '1 Plate Momo' }).expect(200);
    const client = await member(10);
    expect(await client.give()).toBe('1 Plate Momo');
    expect(await card()).toMatchObject({ currentCount: 10, lastRewardVisits: 5 });
    await client.give();
    expect(await card()).toMatchObject({ currentCount: 10, lastRewardVisits: 10 });
    expect((await client.redeem()).body.error.code).toBe('CARD_NOT_FULL');
  });

  test('no gifts is the old way', async () => {
    await owner.patch(`/api/shops/${shop.id}`).send({ extraRewards: [], visitsRequired: 5 }).expect(200);
    const client = await member(5);
    expect(await client.give()).toBe('Momo Combo');
    expect(await card()).toMatchObject({ currentCount: 0 });
  });
});

describe('taking the gifts', () => {
  test('each gift once, and the free item empties the card', async () => {
    const client = await member(5);
    expect((await client.scan()).body.card).toMatchObject({ count: 6, isRewardReady: true, takenUpTo: 0 });
    expect(await client.give()).toBe('1 Tea');
    expect(await card()).toMatchObject({ currentCount: 6, lastRewardVisits: 5, totalRedeemed: 1 });
    expect((await client.redeem().expect(409)).body.error.code).toBe('CARD_NOT_FULL');

    await Membership.update({ currentCount: 10 }, { where: {} });
    expect(await client.give()).toBe('1 Plate Momo');
    await Membership.update({ currentCount: 20 }, { where: {} });
    expect(await client.give()).toBe('Momo Combo');
    expect(await card()).toMatchObject({ currentCount: 0, lastRewardVisits: 0, totalRedeemed: 3 });
  });

  test('a gift that was not taken is not lost', async () => {
    const client = await member(20);
    expect([await client.give(), await client.give(), await client.give()]).toEqual(['1 Tea', '1 Plate Momo', 'Momo Combo']);
    await client.redeem().expect(409);
  });

  test('an unused ticket comes back first, and taps at once give one ticket', async () => {
    const client = await member(12);
    const results = await Promise.all(Array.from({ length: 6 }, () => client.redeem()));
    expect(new Set(results.map((r) => r.body.redemption.id)).size).toBe(1);
    expect(results[0]!.body.redemption.rewardText).toBe('1 Tea');
    expect(await Redemption.count()).toBe(1);
  });

  test('the owner list finds who has a gift ready or one visit away', async () => {
    const client = await member(4);
    const filter = async (name: string) =>
      (await owner.get(`/api/shops/${shop.id}/dashboard/customers?filter=${name}`)).body.total;
    expect([await filter('ready'), await filter('one_away')]).toEqual([0, 1]);
    await client.scan();
    expect([await filter('ready'), await filter('one_away')]).toEqual([1, 0]);
    await client.give();
    expect([await filter('ready'), await filter('one_away')]).toEqual([0, 0]);
  });

  test('alerts name the gift that is close', async () => {
    const client = await member(3);
    const device = await CustomerDevice.findOne({ rejectOnEmpty: true });
    await PushSubscription.create({ customerDeviceId: device.id, endpoint: 'https://fcm.googleapis.com/x', p256dh: 'p', auth: 'a' });
    await client.scan();
    await Membership.update({ lastVisitAt: new Date(0) }, { where: {} });
    await client.scan();
    const texts = (await Notification.findAll({ order: [['createdAt', 'ASC']] })).map((n) => n.body);
    expect(texts).toEqual(['One more visit and you get 1 Tea free.', 'Come and get your 1 Tea.']);
  });
});
