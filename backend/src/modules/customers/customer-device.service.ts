import type { Transaction } from 'sequelize';
import { createToken, hashToken } from '../../utils/tokens';
import { getSettings } from '../settings/settings.service';
import { CustomerDevice } from './customer-device.model';
import { Customer } from './customer.model';

const SEEN_UPDATE_MS = 60 * 60 * 1000;

/**
 * Logs a customer in on one device and returns the token for the cookie. Call it only after a
 * correct OTP. It also ends the sessions of this number that were made without OTP, before
 * joining needed one: they may belong to someone who typed a number that was not theirs.
 */
export async function createDevice(
  customerId: string,
  userAgent: string | null,
  transaction?: Transaction,
): Promise<string> {
  await CustomerDevice.destroy({ where: { customerId, isVerified: false }, transaction });
  const token = createToken();
  await CustomerDevice.create(
    {
      customerId,
      sessionTokenHash: hashToken(token),
      userAgent: userAgent?.slice(0, 500) ?? null,
      lastSeenAt: new Date(),
      isVerified: true,
    },
    { transaction },
  );
  return token;
}

/**
 * `isStale` is true about once an hour, when the cookie should be renewed. A device not used for
 * the customer login days (admin Settings, default 365) is logged out.
 */
export async function findCustomerByDevice(
  token: string,
): Promise<{ customer: Customer; deviceId: string; isStale: boolean } | null> {
  const device = await CustomerDevice.findOne({ where: { sessionTokenHash: hashToken(token) } });
  if (!device) return null;
  const { customerLoginDays } = await getSettings();
  const lastUse = device.lastSeenAt?.getTime() ?? device.createdAt.getTime();
  if (Date.now() - lastUse > customerLoginDays * 24 * 60 * 60 * 1000) {
    await device.destroy();
    return null;
  }
  const customer = await Customer.findByPk(device.customerId);
  if (!customer) return null;

  const isStale = Date.now() - (device.lastSeenAt?.getTime() ?? 0) > SEEN_UPDATE_MS;
  if (isStale) await device.update({ lastSeenAt: new Date() });
  return { customer, deviceId: device.id, isStale };
}

export async function deleteDevice(token: string): Promise<void> {
  await CustomerDevice.destroy({ where: { sessionTokenHash: hashToken(token) } });
}
