import request from 'supertest';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { OwnerSession } from '../src/modules/owners/owner-session.model';
import { Owner } from '../src/modules/owners/owner.model';
import { createSignedToken } from '../src/utils/tokens';
import { clearDatabase, ownerClient } from './helpers';

const app = createApp();
const phone = '9811111111';
beforeEach(clearDatabase);
afterAll(() => sequelize.close());

const login = (code: string, from = phone) =>
  request(app).post('/api/owners/login').send({ phone: from, code });

test('new owner signs up, stays logged in, logs out', async () => {
  await request(app).post('/api/owners/otp').send({ phone }).expect(200, { ok: true });

  const client = await ownerClient(app, phone);
  const me = await client.get('/api/owners/me').expect(200);
  expect(me.body.owner).toMatchObject({ phone, name: 'Test Owner' });

  await client.post('/api/owners/logout').expect(200);
  await client.get('/api/owners/me').expect(401);
  expect(await OwnerSession.count()).toBe(0);
});

test('existing owner logs in without giving a name', async () => {
  await ownerClient(app, phone);
  const res = await login('1234').expect(200);
  expect(res.body).toMatchObject({ isNew: false, owner: { phone } });
  expect(await Owner.count()).toBe(1);
});

test('session cookie is httpOnly and only its hash is stored', async () => {
  await ownerClient(app, phone);
  const cookie = (await login('1234')).headers['set-cookie']![0]!;
  expect(cookie).toMatch(/HttpOnly/);
  expect(cookie).toMatch(/SameSite=Lax/);
  const token = cookie.match(/vc_owner=([^;]+)/)![1]!;
  expect(await OwnerSession.count({ where: { tokenHash: token } })).toBe(0);
});

test('an expired session does not work', async () => {
  const client = await ownerClient(app, phone);
  await OwnerSession.update({ expiresAt: new Date(Date.now() - 1000) }, { where: {} });
  await client.get('/api/owners/me').expect(401);
});

test('using the app moves the end of the session to 30 days later', async () => {
  const DAY = 24 * 60 * 60 * 1000;
  const client = await ownerClient(app, phone);

  // Just logged in: nothing to renew, no new cookie.
  const fresh = await client.get('/api/owners/me').expect(200);
  expect(fresh.headers['set-cookie']).toBeUndefined();

  // 20 days later, 10 days are left: one use gives 30 days again, and a new cookie.
  await OwnerSession.update({ expiresAt: new Date(Date.now() + 10 * DAY) }, { where: {} });
  const used = await client.get('/api/owners/me').expect(200);
  expect(used.headers['set-cookie']![0]).toMatch(/vc_owner=.*Max-Age=2592000/);
  const { expiresAt } = await OwnerSession.findOne({ rejectOnEmpty: true });
  expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 29.9 * DAY);
});

test('wrong OTP fails and gives no cookie or signup token', async () => {
  const res = await login('0000').expect(400);
  expect(res.body.error.code).toBe('WRONG_OTP');
  expect(res.body.signupToken).toBeUndefined();
  expect(res.headers['set-cookie']).toBeUndefined();
});

test.each(['12345', '123', 'abcd', ''])('OTP %j is not 4 digits', async (code) => {
  const res = await login(code).expect(400);
  expect(res.body.error.fields.code).toBeDefined();
});

test('three wrong tries block the number, even with the correct OTP', async () => {
  // Sent together, to check that parallel guesses do not get extra tries.
  const tries = await Promise.all(Array.from({ length: 8 }, () => login('0000')));
  const statuses = tries.map((r) => r.status).sort();
  expect(statuses).toEqual([400, 400, 400, 429, 429, 429, 429, 429]);
  await login('1234').expect(429);
  await login('1234', '9822222222').expect(200);
});

test('OTP requests are limited per number', async () => {
  const send = () => request(app).post('/api/owners/otp').send({ phone });
  for (let i = 0; i < 5; i++) await send().expect(200);
  await send().expect(429);
});

test('signup needs a valid, unexpired token for this purpose', async () => {
  const signup = (signupToken: string) =>
    request(app).post('/api/owners/signup').send({ signupToken, name: 'X' });
  const good = createSignedToken('owner-signup', phone, 5);
  await signup(good.replace(phone, '9822222222')).expect(400);
  await signup(createSignedToken('owner-signup', phone, -1)).expect(400);
  await signup(createSignedToken('other', phone, 5)).expect(400);
  await signup('junk').expect(400);
  expect(await Owner.count()).toBe(0);

  await Promise.all([signup(good).expect(201), signup(good).expect(201)]);
  expect(await Owner.count()).toBe(1);
});
