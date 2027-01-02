import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { Shop } from '../shops/shop.model';
import { getOwnedShop } from '../shops/shop.service';
import { countCounters, limitsOf, lockShop, requireOpenBranch } from '../branches/branch.service';
import { CounterDevice } from './counter-device.model';

interface NewDevice {
  name: string;
  branchId: string | null;
  /** When the plan allows no more phones, the owner says which one stops. */
  replaceId: string | null;
}

/** Registers the owner's current device as a counter and returns its token. See addDevice. */
export async function registerDevice(
  ownerId: string,
  shopId: string,
  input: NewDevice,
  oldToken: string | null,
): Promise<string> {
  const shop = await getOwnedShop(ownerId, shopId);
  return sequelize.transaction(async (transaction) => {
    // Two phones started at the same moment wait for each other, so the limit holds.
    const locked = await lockShop(shop.id, transaction);
    return addDevice(locked, { ...input, isStaff: false }, oldToken, transaction);
  });
}

/** Throws when the plan allows no more phones, not counting the ones that will stop. */
export async function requireCounterRoom(
  shop: Shop,
  stopping: (string | null)[],
  transaction: Transaction,
): Promise<void> {
  const { counters } = limitsOf(shop);
  const ids = stopping.filter((id) => id !== null);
  const stops = ids.length
    ? await CounterDevice.count({ where: { id: ids, shopId: shop.id, revokedAt: null }, transaction })
    : 0;
  if ((await countCounters(shop.id, transaction)) - stops < counters) return;
  throw new AppError(
    409,
    'COUNTER_LIMIT',
    `Your plan allows ${counters} counter ${counters === 1 ? 'phone' : 'phones'}.`,
  );
}

/**
 * Adds a phone to a shop that is locked (lockShop).
 * `oldToken` is the counter token this phone already had, if any. It stops working.
 */
export async function addDevice(
  shop: Shop,
  { name, branchId, replaceId, isStaff }: NewDevice & { isStaff: boolean },
  oldToken: string | null,
  transaction: Transaction,
): Promise<string> {
  const token = createToken();
  const now = new Date();
  await requireOpenBranch(shop, branchId, transaction);
  if (oldToken) {
    await CounterDevice.update(
      { revokedAt: now },
      { where: { tokenHash: hashToken(oldToken), revokedAt: null }, transaction },
    );
  }
  if (replaceId) {
    await CounterDevice.update(
      { revokedAt: now },
      { where: { id: replaceId, shopId: shop.id, revokedAt: null }, transaction },
    );
  }
  await requireCounterRoom(shop, [], transaction);
  await CounterDevice.create(
    { shopId: shop.id, branchId, tokenHash: hashToken(token), name, isStaff, lastSeenAt: now },
    { transaction },
  );
  return token;
}

/** Devices that can still show the QR, most recently used first. */
export async function listDevices(ownerId: string, shopId: string): Promise<CounterDevice[]> {
  const shop = await getOwnedShop(ownerId, shopId);
  return CounterDevice.findAll({
    where: { shopId: shop.id, revokedAt: null },
    order: [['lastSeenAt', 'DESC']],
  });
}

export async function revokeDevice(
  ownerId: string,
  shopId: string,
  deviceId: string,
): Promise<void> {
  const shop = await getOwnedShop(ownerId, shopId);
  const [changed] = await CounterDevice.update(
    { revokedAt: new Date() },
    { where: { id: deviceId, shopId: shop.id, revokedAt: { [Op.is]: null } } },
  );
  if (changed === 0) throw new AppError(404, 'DEVICE_NOT_FOUND', 'Device not found.');
}

export interface Counter {
  id: string;
  shop: Shop;
  branchId: string | null;
  isStaff: boolean;
}

/** Finds the shop and the branch for a counter token, and records that the device is alive. */
export async function getCounter(token: string | null): Promise<Counter> {
  const device =
    token && (await CounterDevice.findOne({ where: { tokenHash: hashToken(token), revokedAt: null } }));
  const shop = device && (await Shop.findByPk(device.shopId));
  // A shop the admin turned off shows no QR.
  if (!shop || shop.turnedOffAt) {
    throw new AppError(401, 'COUNTER_OFF', 'Counter mode is off on this device.');
  }
  await device.update({ lastSeenAt: new Date() });
  return { id: device.id, shop, branchId: device.branchId, isStaff: device.isStaff };
}

/** The same, for what only a staff phone may do. */
export async function getStaffPhone(token: string | null): Promise<Counter> {
  const phone = await getCounter(token);
  if (!phone.isStaff) {
    throw new AppError(403, 'NOT_STAFF_PHONE', 'This phone cannot do this. Ask the owner to set it up.');
  }
  return phone;
}
