import { UniqueConstraintError } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { verifyOtp } from '../otp/otp.service';
import type { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { joinShop, type JoinSource, type VisitResult } from '../visits/visit.service';
import { createDevice } from './customer-device.service';
import { Customer } from './customer.model';

/**
 * Joins a shop from its QR or poster, always after a correct OTP (user decision, 2026-12-21:
 * a number is only used by the person who owns it). A new number gets an account with `name`;
 * a registered one is logged in and keeps its name and cards. Session, membership and first
 * visit are made together.
 */
export async function joinWithOtp(input: {
  shopId: string;
  name: string;
  phone: string;
  code: string;
  ip: string;
  source: JoinSource;
  userAgent: string | null;
}): Promise<VisitResult & { shop: Shop; deviceToken: string }> {
  const shop = await getShop(input.shopId);
  await verifyOtp(input.phone, input.code, input.ip);

  // All or nothing: a join that fails (an old scan, a paused shop) leaves no account behind.
  const run = () =>
    sequelize.transaction(async (transaction) => {
      const customer =
        (await Customer.findOne({ where: { phone: input.phone }, transaction })) ??
        (await Customer.create({ phone: input.phone, name: input.name }, { transaction }));
      const deviceToken = await createDevice(customer.id, input.userAgent, transaction);
      const result = await joinShop(shop, customer.id, input.source, transaction);
      return { ...result, shop, deviceToken };
    });

  try {
    return await run();
  } catch (err) {
    // Another phone made this number's account at the same moment: now it is there to find.
    if (err instanceof UniqueConstraintError) return run();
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
