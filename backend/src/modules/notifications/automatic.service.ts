import type { Transaction } from 'sequelize';
import type { Shop } from '../shops/shop.model';
import type { Membership } from '../visits/membership.model';
import { rewardSteps } from '../visits/reward-steps';
import { fillRewardAlert, getRewardAlerts } from './reward-alerts.service';
import { countAudience } from './audience.service';
import { Notification } from './notification.model';
import { wakeSender } from './sender.service';

function alertText(shop: Shop, { currentCount: count, lastRewardVisits }: Membership) {
  const steps = rewardSteps(shop).filter(
    (step, i, all) => i === all.length - 1 || step.visits > lastRewardVisits,
  );
  const alerts = getRewardAlerts(shop);
  const ready = steps.find((step) => step.visits === count);
  if (ready) return fillRewardAlert(alerts.ready, ready.text);
  // The owner may turn these off. A gift 1 visit away is not then announced as 2 visits away.
  const next = steps.find((step) => step.visits === count + 1);
  if (next) return alerts.one.on ? fillRewardAlert(alerts.one, next.text) : null;
  const soon = steps.find((step) => step.visits === count + 2);
  if (soon && alerts.two.on) return fillRewardAlert(alerts.two, soon.text);
  return null;
}

/** Queues an alert when a gift has just been reached, or is one or two visits away. */
export async function queueCardAlert(
  shop: Shop,
  membership: Membership,
  transaction: Transaction,
): Promise<void> {
  const text = alertText(shop, membership);
  if (!text) return;

  const audience = {
    shopId: shop.id,
    audience: 'member',
    customerId: membership.customerId,
    audienceDays: null,
  } as const;
  if ((await countAudience(audience, transaction)).reachable === 0) return;

  await Notification.create({ ...audience, ...text, isAutomatic: true }, { transaction });
  transaction.afterCommit(() => wakeSender());
}
