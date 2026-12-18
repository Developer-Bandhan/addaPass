import { UniqueConstraintError } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { verifyOtp } from '../otp/otp.service';
import type { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { joinShop, type JoinSource, type VisitResult } from '../visits/visit.service';
import { createDevice } from './customer-device.service';
import { Customer } from './customer.model';

const phoneExists = () =>
  new AppError(
    409,
    'PHONE_EXISTS',
    'This number is already registered. Verify with OTP, or check your number.',
  );

/**
 * Creates the account, device session, membership and first visit together, without OTP.
 * A number that is already registered must log in with OTP instead.
 */
export async function joinAsNewCustomer(input: {
  shopId: string;
  name: string;
  phone: string;
  source: JoinSource;
  userAgent: string | null;
}): Promise<VisitResult & { shop: Shop; deviceToken: string }> {
  const shop = await getShop(input.shopId);
  if ((await Customer.count({ where: { phone: input.phone } })) > 0) throw phoneExists();

  try {
    return await sequelize.transaction(async (transaction) => {
      const customer = await Customer.create(
        { phone: input.phone, name: input.name },
        { transaction },
      );
      const deviceToken = await createDevice(customer.id, input.userAgent, transaction);
      const result = await joinShop(shop, customer.id, input.source, transaction);
      return { ...result, shop, deviceToken };
    });
  } catch (err) {
    // Someone registered the same number between the check and the insert.
    if (err instanceof UniqueConstraintError && 'phone' in err.fields) throw phoneExists();
    throw err;
  }
}

/** Logs an existing customer in on a new device. All their cards and counts stay. */
export async function login(
  phone: string,
  code: string,
  ip: string,
  userAgent: string | null,
): Promise<string> {
  await verifyOtp(phone, code, ip);
  const customer = await Customer.findOne({ where: { phone } });
  if (!customer) {
    throw new AppError(
      404,
      'NOT_REGISTERED',
      'This number has no card yet. Scan the QR at a shop to get your first card.',
    );
  }
  return createDevice(customer.id, userAgent);
}
