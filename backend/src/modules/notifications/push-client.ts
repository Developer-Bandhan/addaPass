import { sendNotification, WebPushError } from 'web-push';
import { env } from '../../config/env';

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** What public/sw.js receives. */
export interface PushMessage {
  title: string;
  body: string;
  icon: string | null;
  image: string | null;
  url: string;
  /** A second message with the same tag replaces the first one on the phone. */
  tag: string;
}

const KEEP_FOR_SECONDS = 2 * 24 * 60 * 60; // while the phone is off

/** Sends to one browser. "gone" means that the subscription no longer exists. */
export async function sendPush(
  target: PushTarget,
  message: PushMessage,
): Promise<'sent' | 'gone' | 'failed'> {
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(message),
      { vapidDetails: env.vapid, TTL: KEEP_FOR_SECONDS, timeout: 10_000 },
    );
    return 'sent';
  } catch (err) {
    if (err instanceof WebPushError) {
      if (err.statusCode === 404 || err.statusCode === 410) return 'gone';
      console.error(`Push service answered ${err.statusCode}: ${err.body}`);
    } else {
      console.error('Push failed:', err instanceof Error ? err.message : err);
    }
    return 'failed';
  }
}
