import { Op } from 'sequelize';
import { Shop } from '../shops/shop.model';
import { findTargets, nextCustomers } from './audience.service';
import { Notification } from './notification.model';
import { PushSubscription } from './push-subscription.model';
import { sendPush, type PushMessage } from './push-client';

const CUSTOMERS_PER_BATCH = 50;
const CHECK_EVERY_MS = 60_000;

let timer: NodeJS.Timeout | undefined;
let running: Promise<void> | undefined;
let runAgain = false;

const toMessage = (notification: Notification, shop: Shop): PushMessage => ({
  title: shop.name,
  body: `${notification.title}\n${notification.body}`,
  icon: shop.logoUrl,
  image: notification.imageUrl,
  url: `/c/offer/${notification.id}`,
  tag: notification.id,
});

/**
 * Sends one notification batch by batch. Progress is saved after every batch, so a restart
 * continues from there. At most one batch is sent twice, and the tag hides that on the phone.
 */
async function sendNotification(notification: Notification): Promise<void> {
  const shop = await Shop.findByPk(notification.shopId, { rejectOnEmpty: true });
  const message = toMessage(notification, shop);
  await notification.update({ status: 'sending' });

  for (;;) {
    const customerIds = await nextCustomers(
      notification,
      notification.cursorCustomerId,
      CUSTOMERS_PER_BATCH,
    );
    if (customerIds.length === 0) break;

    const targets = await findTargets(customerIds);
    const results = await Promise.all(
      targets.map(async (target) => ({ target, result: await sendPush(target, message) })),
    );

    const gone = results.filter((r) => r.result === 'gone').map((r) => r.target.id);
    if (gone.length > 0) await PushSubscription.destroy({ where: { id: gone } });

    // Counts customers, not devices.
    const reached = new Set(
      results.filter((r) => r.result === 'sent').map((r) => r.target.customerId),
    );
    await notification.update({
      sentCount: notification.sentCount + reached.size,
      cursorCustomerId: customerIds.at(-1)!,
    });
  }
  await notification.update({ status: 'sent' });
}

/** Sends everything that is waiting, oldest first. */
export async function sendWaiting(): Promise<void> {
  const waiting = await Notification.findAll({
    where: { status: { [Op.in]: ['pending', 'sending'] } },
    order: [['createdAt', 'ASC']],
  });
  for (const notification of waiting) {
    try {
      await sendNotification(notification);
    } catch (err) {
      // Stays unfinished, so the next check tries again.
      console.error(`Notification ${notification.id} was interrupted:`, err);
    }
  }
}

/**
 * Asks the background sender to look for work now. Does nothing until startSender is called.
 * One server process sends at a time; running several backend copies would send duplicates.
 */
export function wakeSender(): void {
  if (!timer) return;
  if (running) {
    runAgain = true;
    return;
  }
  running = sendWaiting()
    .catch((err) => console.error('Notification sender failed:', err))
    .finally(() => {
      running = undefined;
      if (runAgain) {
        runAgain = false;
        wakeSender();
      }
    });
}

/** Starts background sending, and finishes what an earlier run left behind. */
export function startSender(): void {
  timer ??= setInterval(wakeSender, CHECK_EVERY_MS);
  wakeSender();
}

export function stopSender(): void {
  clearInterval(timer);
  timer = undefined;
}
