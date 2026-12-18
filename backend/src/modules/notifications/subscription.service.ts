import { Op } from 'sequelize';
import { PushSubscription } from './push-subscription.model';
import type { PushTarget } from './push-client';

/** Turns notifications on for one device. A device keeps only its newest subscription. */
export async function subscribe(customerDeviceId: string, target: PushTarget): Promise<void> {
  await PushSubscription.destroy({
    where: { customerDeviceId, endpoint: { [Op.ne]: target.endpoint } },
  });
  // The browser keeps its endpoint when another customer logs in, so it may move to a new device.
  await PushSubscription.upsert(
    { customerDeviceId, ...target, enabled: true },
    { conflictFields: ['endpoint'], fields: ['customerDeviceId', 'p256dh', 'auth', 'enabled'] },
  );
}

export async function turnOff(customerDeviceId: string): Promise<void> {
  await PushSubscription.update({ enabled: false }, { where: { customerDeviceId } });
}

export const isOn = async (customerDeviceId: string): Promise<boolean> =>
  (await PushSubscription.count({ where: { customerDeviceId, enabled: true } })) > 0;
