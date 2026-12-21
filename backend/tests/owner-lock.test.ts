import request from 'supertest';
import { afterAll, beforeEach, expect, test, vi } from 'vitest';
import { createApp } from '../src/app';
import { sequelize } from '../src/database';
import { OwnerPasskey } from '../src/modules/owners/owner-passkey.model';
import { OwnerSession } from '../src/modules/owners/owner-session.model';
import { clearDatabase, ownerClient, shopInput } from './helpers';

// A real fingerprint needs a phone. The browser's answer is checked by the WebAuthn library;
// here it says yes or no, and the tests check what the app does with that.
const webauthn = vi.hoisted(() => ({ isGood: true, challenges: [] as string[] }));
vi.mock('@simplewebauthn/server', async (original) => {
  const real = await original<typeof import('@simplewebauthn/server')>();
  return {
    ...real,
    verifyRegistrationResponse: vi.fn(async (opts: { expectedChallenge: string }) => {
      webauthn.challenges.push(opts.expectedChallenge);
      return webauthn.isGood
        ? {
            verified: true,
            registrationInfo: {
              credential: { id: 'cred-1', publicKey: new Uint8Array([1, 2, 3]), counter: 0, transports: ['internal'] },
            },
          }
        : { verified: false };
    }),
    verifyAuthenticationResponse: vi.fn(async (opts: { expectedChallenge: string; expectedOrigin: string; expectedRPID: string }) => {
      webauthn.challenges.push(`${opts.expectedChallenge} ${opts.expectedOrigin} ${opts.expectedRPID}`);
      if (!webauthn.isGood) throw new Error('Bad signature');
      return { verified: true, authenticationInfo: { newCounter: 7 } };
    }),
  };
});

const app = createApp();
const ORIGIN = 'https://addapass.example';
const answer = (id = 'cred-1') => ({
  response: { id, rawId: id, type: 'public-key', response: { clientDataJSON: 'x' }, clientExtensionResults: {} },
});

beforeEach(async () => {
  await clearDatabase();
  webauthn.isGood = true;
  webauthn.challenges = [];
});
afterAll(() => sequelize.close());

async function lockedOnClient(signedUp?: Awaited<ReturnType<typeof ownerClient>>) {
  const client = signedUp ?? (await ownerClient(app, '9811111111'));
  const options = await client.post('/api/owners/lock/setup-options').set('Origin', ORIGIN).expect(200);
  expect(options.body).toMatchObject({
    rp: { id: 'addapass.example', name: 'AddaPass' },
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
  });
  const done = await client.post('/api/owners/lock/setup').set('Origin', ORIGIN).send(answer()).expect(200);
  expect(done.body).toEqual({ isOn: true, isLocked: false });
  expect(webauthn.challenges).toEqual([options.body.challenge]);
  return client;
}

test('lock is off at first; turning it on keeps the app open right after', async () => {
  const client = await ownerClient(app, '9811111111');
  await client.get('/api/owners/lock').expect(200, { isOn: false, isLocked: false });

  await lockedOnClient(client);
  expect(await OwnerPasskey.count()).toBe(1);
});

test('a locked app refuses owner requests until the fingerprint unlocks it', async () => {
  const client = await lockedOnClient();
  await client.get('/api/owners/me').expect(200);

  await client.post('/api/owners/lock/lock-now').expect(200, { isOn: true, isLocked: true });
  const refused = await client.get('/api/owners/me').expect(423);
  expect(refused.body.error.code).toBe('APP_LOCKED');
  await client.get('/api/shops').expect(423);
  await client.get('/api/owners/lock').expect(200, { isOn: true, isLocked: true });

  const options = await client.post('/api/owners/lock/unlock-options').set('Origin', ORIGIN).expect(200);
  expect(options.body.allowCredentials).toEqual([{ id: 'cred-1', type: 'public-key', transports: ['internal'] }]);
  expect(options.body.userVerification).toBe('required');

  await client.post('/api/owners/lock/unlock').set('Origin', ORIGIN).send(answer()).expect(200, { isOn: true, isLocked: false });
  expect(webauthn.challenges.at(-1)).toBe(`${options.body.challenge} ${ORIGIN} addapass.example`);
  expect((await OwnerPasskey.findOne())!.counter).toBe(7);
  await client.get('/api/owners/me').expect(200);
});

test('a wrong answer, another passkey or a used challenge does not unlock', async () => {
  const client = await lockedOnClient();
  await client.post('/api/owners/lock/lock-now').expect(200);

  // No challenge asked for yet.
  await client.post('/api/owners/lock/unlock').set('Origin', ORIGIN).send(answer()).expect(400);

  await client.post('/api/owners/lock/unlock-options').set('Origin', ORIGIN).expect(200);
  await client.post('/api/owners/lock/unlock').set('Origin', ORIGIN).send(answer('other-cred')).expect(400);

  await client.post('/api/owners/lock/unlock-options').set('Origin', ORIGIN).expect(200);
  webauthn.isGood = false;
  await client.post('/api/owners/lock/unlock').set('Origin', ORIGIN).send(answer()).expect(400);

  // That challenge is used up, even though a good answer comes after it.
  webauthn.isGood = true;
  await client.post('/api/owners/lock/unlock').set('Origin', ORIGIN).send(answer()).expect(400);
  await client.get('/api/owners/me').expect(423);
});

test('5 minutes without use locks the app; using it keeps it open', async () => {
  const client = await lockedOnClient();

  // 4 minutes left: a use moves the end to 5 minutes from now.
  await OwnerSession.update({ unlockedUntil: new Date(Date.now() + 60_000) }, { where: {} });
  await client.get('/api/owners/me').expect(200);
  const session = (await OwnerSession.findOne())!;
  expect(session.unlockedUntil!.getTime()).toBeGreaterThan(Date.now() + 4 * 60_000);

  await OwnerSession.update({ unlockedUntil: new Date(Date.now() - 1000) }, { where: {} });
  await client.get('/api/owners/me').expect(423);
});

test('the lock is per login: another phone stays open, and logout still works when locked', async () => {
  const client = await lockedOnClient();
  const other = request.agent(app);
  await other.post('/api/owners/login').send({ phone: '9811111111', code: '1234' }).expect(200);
  await client.post('/api/owners/lock/lock-now').expect(200);

  await other.get('/api/owners/me').expect(200);
  await client.get('/api/owners/me').expect(423);

  // Forgot the phone's lock: log out and log in again with OTP.
  await client.post('/api/owners/logout').expect(200);
  await client.get('/api/owners/me').expect(401);
});

test('turning it off needs an unlocked app and removes the passkey', async () => {
  const client = await lockedOnClient();
  await client.post('/api/owners/lock/lock-now').expect(200);
  await client.delete('/api/owners/lock').expect(423);
  await client.post('/api/owners/lock/setup-options').set('Origin', ORIGIN).expect(423);

  await OwnerSession.update({ unlockedUntil: new Date(Date.now() + 60_000) }, { where: {} });
  await client.delete('/api/owners/lock').expect(200, { isOn: false, isLocked: false });
  expect(await OwnerPasskey.count()).toBe(0);
  await client.post('/api/owners/lock/lock-now').expect(400);
  await client.get('/api/owners/me').expect(200);
});

test('setup needs a good answer and the browser origin; not logged in gets 401', async () => {
  const client = await ownerClient(app, '9811111111');
  await client.post('/api/owners/lock/setup-options').expect(400);

  await client.post('/api/owners/lock/setup-options').set('Origin', ORIGIN).expect(200);
  webauthn.isGood = false;
  await client.post('/api/owners/lock/setup').set('Origin', ORIGIN).send(answer()).expect(400);
  await client.post('/api/owners/lock/setup').set('Origin', ORIGIN).send({ response: { id: 'x' } }).expect(400);
  await client.get('/api/owners/lock').expect(200, { isOn: false, isLocked: false });

  await request(app).get('/api/owners/lock').expect(401);
  await request(app).post('/api/owners/lock/unlock').send(answer()).expect(401);
});

test('the counter QR on the same phone keeps working while the owner app is locked', async () => {
  const client = await lockedOnClient();
  const { body } = await client.post('/api/shops').send(shopInput).expect(201);
  await client.post(`/api/shops/${body.shop.id}/counter-devices`).send({ name: 'Counter phone' }).expect(201);

  await client.post('/api/owners/lock/lock-now').expect(200);
  await client.get('/api/owners/me').expect(423);
  await client.get('/api/counter/qr').expect(200);
});
