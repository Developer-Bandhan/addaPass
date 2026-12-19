import request from 'supertest';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { BillingSettings, Payment, Plan } from '../src/modules/billing/billing.model';
import { createRazorpayProvider, sign } from '../src/modules/billing/razorpay.provider';
import { handleRazorpayEvent } from '../src/modules/billing/razorpay.webhook';
import { Shop } from '../src/modules/shops/shop.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

const app = createApp();
const KEYS = { keyId: 'rzp_test_abc', keySecret: 'key-secret' };
const WEBHOOK_SECRET = 'webhook-secret';

let shop: Shop;
let owner: Awaited<ReturnType<typeof ownerClient>>;
let month: Plan;

beforeEach(async () => {
  await clearDatabase();
  await BillingSettings.update({ trialDays: 30, graceDays: 5, supportPhone: null }, { where: {} });
  await Plan.destroy({ where: {} });
  month = await Plan.create({ months: 1, price: 99 });
  owner = await ownerClient(app, '9811111111');
  const { body } = await owner.post('/api/shops').send(shopInput).expect(201);
  shop = (await Shop.findByPk(body.shop.id))!;
});
afterAll(() => sequelize.close());

/** A fake Razorpay API that remembers what it was asked. */
function fakeRazorpay(answer: (url: string) => { status: number; body: object }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const request = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const { status, body } = answer(url);
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
  return { calls, provider: createRazorpayProvider(KEYS, request) };
}

/** A payment as the server keeps it, with a Razorpay order id. */
async function startedPayment(orderId = 'order_1') {
  const { body } = await owner
    .post(`/api/shops/${shop.id}/plan/payments`)
    .send({ planId: month.id, code: null })
    .expect(201);
  const payment = (await Payment.findByPk(body.payment.id))!;
  await payment.update({ providerRef: orderId });
  return payment;
}

describe('Razorpay payment window', () => {
  test('starts an order for the price in paise and gives the page only public values', async () => {
    const { calls, provider } = fakeRazorpay(() => ({ status: 200, body: { id: 'order_9' } }));
    const payment = await startedPayment();
    const started = await provider.start(payment);

    expect(started).toEqual({
      providerRef: 'order_9',
      checkout: { keyId: 'rzp_test_abc', orderId: 'order_9', amount: 9900, currency: 'INR' },
    });
    expect(JSON.stringify(started)).not.toContain(KEYS.keySecret);
    expect(calls[0]!.url).toBe('https://api.razorpay.com/v1/orders');
    expect(JSON.parse(calls[0]!.init.body as string)).toMatchObject({
      amount: 9900,
      currency: 'INR',
      receipt: payment.id,
    });
    const auth = (calls[0]!.init.headers as Record<string, string>).Authorization;
    expect(auth).toBe(`Basic ${Buffer.from('rzp_test_abc:key-secret').toString('base64')}`);
  });

  test('counts a payment only with the right signature for this order', async () => {
    const { provider } = fakeRazorpay(() => ({ status: 200, body: { status: 'created' } }));
    const payment = await startedPayment('order_1');
    const proof = (orderId: string, signature: string) => ({
      razorpay_order_id: orderId,
      razorpay_payment_id: 'pay_1',
      razorpay_signature: signature,
    });
    const right = sign('order_1|pay_1', KEYS.keySecret);

    expect(await provider.isPaid(payment, proof('order_1', right))).toBe(true);
    expect(await provider.isPaid(payment, proof('order_1', 'f'.repeat(64)))).toBe(false);
    expect(await provider.isPaid(payment, proof('order_1', sign('order_1|pay_1', 'other')))).toBe(false);
    // A signature of another order does not work here.
    expect(await provider.isPaid(payment, proof('order_2', sign('order_2|pay_1', KEYS.keySecret)))).toBe(false);
  });

  test('when the window closed without a success, it asks Razorpay', async () => {
    let order = { status: 'attempted', amount_paid: 0 };
    const { calls, provider } = fakeRazorpay(() => ({ status: 200, body: order }));
    const payment = await startedPayment('order_1');

    expect(await provider.isPaid(payment, 'cancelled')).toBe(false);
    expect(calls.at(-1)!.url).toBe('https://api.razorpay.com/v1/orders/order_1');
    order = { status: 'paid', amount_paid: 9900 };
    expect(await provider.isPaid(payment, null)).toBe(true);
    order = { status: 'paid', amount_paid: 100 };
    expect(await provider.isPaid(payment, null)).toBe(false);
  });

  test('a Razorpay error becomes a message the owner can read', async () => {
    const { provider } = fakeRazorpay(() => ({ status: 500, body: { error: 'down' } }));
    const payment = await startedPayment();
    await expect(provider.start(payment)).rejects.toMatchObject({
      status: 502,
      code: 'PAYMENT_GATEWAY_ERROR',
    });
  });
});

describe('Razorpay webhook', () => {
  const event = (orderId: string, amount = 9900, name = 'order.paid', status = 'captured') =>
    Buffer.from(
      JSON.stringify({
        event: name,
        payload: { payment: { entity: { order_id: orderId, amount, status } } },
      }),
    );
  const send = (body: Buffer, signature = sign(body, WEBHOOK_SECRET)) =>
    handleRazorpayEvent(body, signature, WEBHOOK_SECRET);

  test('makes the plan longer once, however often it comes', async () => {
    const payment = await startedPayment('order_1');
    const before = shop.planEndsAt.getTime();

    const results = await Promise.all([send(event('order_1')), send(event('order_1'))]);
    expect(results.sort()).toEqual(['already', 'paid']);
    expect(await send(event('order_1', 9900, 'payment.captured'))).toBe('already');

    await payment.reload();
    await shop.reload();
    expect(payment.status).toBe('paid');
    expect(shop.planEndsAt.getTime()).toBeGreaterThan(before);
    expect(shop.isTrial).toBe(false);
  });

  test('also counts a payment whose window was closed before the money came', async () => {
    const payment = await startedPayment('order_1');
    await payment.update({ status: 'failed' });
    expect(await send(event('order_1'))).toBe('paid');
    expect((await payment.reload()).status).toBe('paid');
  });

  test('refuses a wrong signature and changes nothing for a wrong amount or other events', async () => {
    const payment = await startedPayment('order_1');
    await expect(send(event('order_1'), sign(event('order_1'), 'guess'))).rejects.toMatchObject({
      status: 400,
    });
    await expect(handleRazorpayEvent(event('order_1'), undefined, WEBHOOK_SECRET)).rejects.toMatchObject({
      status: 400,
    });
    expect(await send(event('order_1', 100))).toBe('wrong-amount');
    expect(await send(event('order_1', 9900, 'payment.failed', 'failed'))).toBe('ignored');
    expect(await send(event('order_1', 9900, 'order.paid', 'authorized'))).toBe('ignored');
    expect(await send(event('order_unknown'))).toBe('unknown');
    expect((await payment.reload()).status).toBe('pending');
  });

  test('the address is closed while Razorpay is not set up', async () => {
    const body = event('order_1');
    await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('X-Razorpay-Signature', sign(body, WEBHOOK_SECRET))
      .send(body)
      .expect(404);
  });
});
