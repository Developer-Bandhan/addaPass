import { createECDH, randomBytes } from 'node:crypto';
import { EventEmitter } from 'node:events';
import https from 'node:https';
import { Readable } from 'node:stream';
import { generateVAPIDKeys } from 'web-push';
import { afterEach, expect, test, vi } from 'vitest';
import { env } from '../src/config/env';
import { sendPush } from '../src/modules/notifications/push-client';

// Uses the real web-push library. Only the network is replaced.
Object.assign(env.vapid, generateVAPIDKeys());
afterEach(() => vi.restoreAllMocks());

const browser = createECDH('prime256v1');
const target = {
  endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
  p256dh: browser.generateKeys('base64url'),
  auth: randomBytes(16).toString('base64url'),
};
const message = { title: 'Shop', body: 'Hi', icon: null, image: null, url: '/c', tag: '1' };

function pushServiceAnswers(statusCode: number) {
  return vi.spyOn(https, 'request').mockImplementation(((
    _options: unknown,
    onResponse: (response: unknown) => void,
  ) => {
    const response = Object.assign(Readable.from(['']), { statusCode, headers: {} });
    return Object.assign(new EventEmitter(), {
      write: () => true,
      end: () => setImmediate(() => onResponse(response)),
      destroy: () => {},
    });
  }) as never);
}

test.each([
  [201, 'sent'],
  [404, 'gone'],
  [410, 'gone'],
  [500, 'failed'],
])('push service status %i means "%s"', async (status, result) => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const network = pushServiceAnswers(status);
  expect(await sendPush(target, message)).toBe(result);
  expect(network).toHaveBeenCalledOnce();
});
