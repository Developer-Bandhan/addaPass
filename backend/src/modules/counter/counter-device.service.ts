import { Op } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { Shop } from '../shops/shop.model';
import { getOwnedShop } from '../shops/shop.service';
import { CounterDevice } from './counter-device.model';

/**
 * Registers the owner's current device as a counter and returns its token.
 * `oldToken` is the counter token this device already had, if any. It stops working.
 */
export async function registerDevice(
  ownerId: string,
  shopId: string,
  name: string,
  oldToken: string | null,
): Promise<string> {
  const shop = await getOwnedShop(ownerId, shopId);
  const token = createToken();
  const now = new Date();
  await sequelize.transaction(async (transaction) => {
    if (oldToken) {
      await CounterDevice.update(
        { revokedAt: now },
        { where: { tokenHash: hashToken(oldToken), revokedAt: null }, transaction },
      );
    }
    await CounterDevice.create(
      { shopId: shop.id, tokenHash: hashToken(token), name, lastSeenAt: now },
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

/** Finds the shop for a counter token and records that the device is alive. */
export async function getCounterShop(token: string | null): Promise<Shop> {
  const device =
    token && (await CounterDevice.findOne({ where: { tokenHash: hashToken(token), revokedAt: null } }));
  const shop = device && (await Shop.findByPk(device.shopId));
  // A shop the admin turned off shows no QR.
  if (!shop || shop.turnedOffAt) {
    throw new AppError(401, 'COUNTER_OFF', 'Counter mode is off on this device.');
  }
  await device.update({ lastSeenAt: new Date() });
  return shop;
}
