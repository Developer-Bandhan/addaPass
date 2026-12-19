import { Op, QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { Shop } from '../shops/shop.model';
import { Payment, type PaymentMethod } from './billing.model';
import { paymentProvider } from './payment.provider';
import { getPrice, type Price } from './pricing.service';
import { isStopped } from './subscription.service';

const codeTries = createLimiter('discount-code', 20, 15);

/** The price for this shop, with a discount code if one was typed. */
export async function quote(shop: Shop, planId: string, code: string | null): Promise<Price> {
  if (code) await codeTries.use(shop.id);
  return getPrice(shop.id, planId, code);
}

/** All changes to a shop's plan wait for this lock, so two at the same moment both count. */
const lockShop = (shopId: string, transaction: Transaction): Promise<Shop> =>
  Shop.findByPk(shopId, { transaction, lock: transaction.LOCK.UPDATE, rejectOnEmpty: true });

/** The same day some months later, in India. 31 January + 1 month = 28 February. */
async function addMonths(from: Date, months: number, transaction: Transaction): Promise<Date> {
  const [row] = await sequelize.query<{ date: Date }>(
    `SELECT (CAST(:from AS timestamptz) AT TIME ZONE 'Asia/Kolkata'
             + make_interval(months => :months)) AT TIME ZONE 'Asia/Kolkata' AS date`,
    { replacements: { from: from.toISOString(), months }, type: QueryTypes.SELECT, transaction },
  );
  return row!.date;
}

/**
 * Marks the payment as paid and makes the plan longer. The new months follow the old end, so
 * paying early loses nothing. After a stop they start today: the shop had nothing in between.
 */
async function applyPayment(payment: Payment, shop: Shop, transaction: Transaction): Promise<void> {
  const now = new Date();
  const start = (await isStopped(shop)) ? now : shop.planEndsAt;
  const endsAfter = await addMonths(start, payment.months, transaction);
  await payment.update(
    { status: 'paid', paidAt: now, endedBefore: shop.planEndsAt, endsAfter },
    { transaction },
  );
  await shop.update({ planEndsAt: endsAfter, isTrial: false }, { transaction });
}

/**
 * Starts an online payment. Returns null as the window when there is nothing to pay.
 * `checkout` is what the page needs to open the gateway's window.
 */
export async function startPayment(
  shop: Shop,
  planId: string,
  code: string | null,
): Promise<{ payment: Payment; window: string | null; checkout: object | null }> {
  const provider = paymentProvider;
  if (!provider) {
    throw new AppError(409, 'NO_ONLINE_PAYMENT', 'Online payment is not available yet.');
  }
  if (code) await codeTries.use(shop.id);
  const payment = await sequelize.transaction(async (transaction) => {
    const locked = await lockShop(shop.id, transaction);
    const { months, price, discount, amount, discountId } = await getPrice(
      shop.id,
      planId,
      code,
      transaction,
    );
    const created = await Payment.create(
      { shopId: shop.id, months, price, discount, amount, discountId, method: 'online' },
      { transaction },
    );
    if (amount === 0) await applyPayment(created, locked, transaction);
    return created;
  });
  if (payment.status === 'paid') return { payment, window: null, checkout: null };

  // The gateway is asked outside the lock: it can take seconds.
  try {
    const { providerRef, checkout } = await provider.start(payment);
    await payment.update({ providerRef });
    return { payment, window: provider.name, checkout };
  } catch (err) {
    await payment.update({ status: 'failed' });
    throw err;
  }
}

/**
 * Finishes an online payment after the payment window closed. Safe to call again: a payment
 * that is already paid is not counted twice.
 */
export async function completePayment(
  shopId: string,
  paymentId: string,
  proof: unknown,
): Promise<Payment> {
  const found = await Payment.findOne({ where: { id: paymentId, shopId, method: 'online' } });
  if (!found) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  if (found.status !== 'pending') return found;
  // Asked before the lock: the gateway can take seconds to answer.
  const isPaid = (await paymentProvider?.isPaid(found, proof)) ?? false;

  return sequelize.transaction(async (transaction) => {
    const shop = await lockShop(shopId, transaction);
    const payment = await found.reload({ transaction });
    if (payment.status !== 'pending') return payment;
    if (isPaid) await applyPayment(payment, shop, transaction);
    else await payment.update({ status: 'failed' }, { transaction });
    return payment;
  });
}

/**
 * The gateway says the money for this payment came (its webhook). Counts it once. A payment that
 * was marked failed counts too: the window may have closed before a slow UPI payment went through,
 * and the money is there. A different amount is not counted.
 */
export async function confirmGatewayPayment(
  providerRef: string,
  amountPaise: number,
): Promise<'paid' | 'already' | 'unknown' | 'wrong-amount'> {
  return sequelize.transaction(async (transaction) => {
    const found = await Payment.findOne({ where: { providerRef, method: 'online' }, transaction });
    if (!found) return 'unknown';
    const shop = await lockShop(found.shopId, transaction);
    const payment = await found.reload({ transaction });
    if (payment.status === 'paid' || payment.status === 'cancelled') return 'already';
    if (amountPaise !== payment.amount * 100) return 'wrong-amount';
    await applyPayment(payment, shop, transaction);
    return 'paid';
  });
}

/** Payments of one shop that the owner sees. */
export const listPaid = (shopId: string): Promise<Payment[]> =>
  Payment.findAll({
    where: { shopId, status: 'paid' },
    order: [['paidAt', 'DESC']],
    limit: 24,
  });

// --- admin ---

/** Enters a payment that the admin got in another way. */
export const addManualPayment = (
  shopId: string,
  input: { months: number; amount: number; method: PaymentMethod; note: string | null },
): Promise<Payment> =>
  sequelize.transaction(async (transaction) => {
    const shop = await lockShop(shopId, transaction);
    const payment = await Payment.create(
      { ...input, shopId, price: input.amount },
      { transaction },
    );
    await applyPayment(payment, shop, transaction);
    return payment;
  });

/**
 * Takes back a payment that was entered by mistake or paid back. The plan goes back to its old
 * end, unless it was changed again after this payment. The admin then sets the date by hand.
 */
export const cancelPayment = (
  paymentId: string,
): Promise<{ payment: Payment; isDateRestored: boolean }> =>
  sequelize.transaction(async (transaction) => {
    const found = await Payment.findByPk(paymentId, { transaction });
    if (!found) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    const shop = await lockShop(found.shopId, transaction);
    const payment = await found.reload({ transaction });
    if (payment.status !== 'paid') {
      throw new AppError(409, 'NOT_PAID', 'Only a paid payment can be cancelled.');
    }
    await payment.update({ status: 'cancelled' }, { transaction });

    const isDateRestored = shop.planEndsAt.getTime() === payment.endsAfter?.getTime();
    const otherPayments = await Payment.count({
      where: { shopId: shop.id, status: 'paid', id: { [Op.ne]: payment.id } },
      transaction,
    });
    await shop.update(
      {
        planEndsAt: isDateRestored ? payment.endedBefore! : shop.planEndsAt,
        isTrial: otherPayments === 0,
      },
      { transaction },
    );
    return { payment, isDateRestored };
  });

/** Sets the end of a plan by hand: the end of this day in India. */
export async function setPlanEnd(shopId: string, endsOn: string): Promise<void> {
  const planEndsAt = new Date(`${endsOn}T23:59:59+05:30`);
  const [changed] = await Shop.update({ planEndsAt }, { where: { id: shopId } });
  if (changed === 0) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
}
