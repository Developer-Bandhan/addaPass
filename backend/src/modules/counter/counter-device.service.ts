import { Op } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { Shop } from '../shops/shop.model';
import { getOwnedShop } from '../shops/shop.service';
import { countCounters, limitsOf, lockShop, requireOpenBranch } from '../branches/branch.service';
import { CounterDevice } from './counter-device.model';

/**
 * Registers the owner's current device as a counter and returns its token.
 * `oldToken` is the counter token this device already had, if any. It stops working.
 * When the plan allows no more phones, the owner says which one stops (`replaceId`).
 */
export async function registerDevice(
  ownerId: string,
  shopId: string,
  { name, branchId, replaceId }: { name: string; branchId: string | null; replaceId: string | null },
  oldToken: string | null,
): Promise<string> {
  const shop = await getOwnedShop(ownerId, shopId);
  const token = createToken();
  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    // Two phones started at the same moment wait for each other, so the limit holds.
    const locked = await lockShop(shop.id, transaction);
    await requireOpenBranch(locked, branchId, transaction);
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
    const { counters } = limitsOf(locked);
    if ((await countCounters(shop.id, transaction)) >= counters) {
      throw new AppError(
        409,
        'COUNTER_LIMIT',
        `Your plan allows ${counters} counter ${counters === 1 ? 'phone' : 'phones'}.`,
      );
    }
    await CounterDevice.create(
      { shopId: shop.id, branchId, tokenHash: hashToken(token), name, lastSeenAt: now },
      { transaction },
    );
  });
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

/** Finds the shop and the branch for a counter token, and records that the device is alive. */
export async function getCounter(
  token: string | null,
): Promise<{ shop: Shop; branchId: string | null }> {
  const device =
    token && (await CounterDevice.findOne({ where: { tokenHash: hashToken(token), revokedAt: null } }));
  const shop = device && (await Shop.findByPk(device.shopId));
  // A shop the admin turned off shows no QR.
  if (!shop || shop.turnedOffAt) {
    throw new AppError(401, 'COUNTER_OFF', 'Counter mode is off on this device.');
  }
  await device.update({ lastSeenAt: new Date() });
  return { shop, branchId: device.branchId };
}
