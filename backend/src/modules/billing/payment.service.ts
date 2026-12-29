import { Op, QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { createLimiter } from '../../utils/rate-limit';
import { closeWhatIsOver, lockShop } from '../branches/branch.service';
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

/** The same day some months later, in India. 31 January + 1 month = 28 February. */
async function addMonths(from: Date, months: number, transaction?: Transaction): Promise<Date> {
  const [row] = await sequelize.query<{ date: Date }>(
    `SELECT (CAST(:from AS timestamptz) AT TIME ZONE 'Asia/Kolkata'
             + make_interval(months => :months)) AT TIME ZONE 'Asia/Kolkata' AS date`,
    { replacements: { from: from.toISOString(), months }, type: QueryTypes.SELECT, transaction },
  );
  return row!.date;
}

/**
 * From when the new months count. Normally from the end of the plan. When the owner changes to a
 * plan with other limits, the money left on the old plan becomes days of the new one: 10 days of
 * a ₹99 month are about 4 days of a ₹249 month. A smaller plan never gives fewer days.
 */
async function startOf(
  payment: Pick<Payment, 'branches' | 'counters' | 'price' | 'months'>,
  shop: Shop,
  transaction?: Transaction,
): Promise<Date> {
  const now = new Date();
  if (await isStopped(shop)) return now;
  const left = shop.planEndsAt.getTime() - now.getTime();
  if (shop.isTrial || left <= 0) return shop.planEndsAt;
  const last = await Payment.findOne({
    where: { shopId: shop.id, status: 'paid' },
    order: [['paidAt', 'DESC']],
    transaction,
  });
  if (!last || (last.branches === payment.branches && last.counters === payment.counters)) {
    return shop.planEndsAt;
  }
  const newRate = payment.price / payment.months;
  if (newRate === 0) return shop.planEndsAt;
  const worth = (left * (last.amount / last.months)) / newRate;
  const isSmaller = payment.branches <= last.branches && payment.counters <= last.counters;
  return new Date(now.getTime() + (isSmaller ? Math.max(left, worth) : worth));
}

/** When the shop's plan would end if it buys this plan now. */
export const endAfterBuying = async (shop: Shop, price: Price): Promise<Date> =>
  addMonths(await startOf(price, shop), price.months);

/**
 * Marks the payment as paid and makes the plan longer. The new months follow the old end, so
 * paying early loses nothing. After a stop they start today: the shop had nothing in between.
 */
async function applyPayment(payment: Payment, shop: Shop, transaction: Transaction): Promise<void> {
  const now = new Date();
  const start = await startOf(payment, shop, transaction);
  const endsAfter = await addMonths(start, payment.months, transaction);
  await payment.update(
    {
      status: 'paid',
      paidAt: now,
      endedBefore: shop.planEndsAt,
      endsAfter,
      branchesBefore: shop.maxBranches,
      countersBefore: shop.maxCounters,
    },
    { transaction },
  );
  await shop.update(
    {
      planEndsAt: endsAfter,
      isTrial: false,
      maxBranches: payment.branches,
      maxCounters: payment.counters,
    },
    { transaction },
  );
  await closeWhatIsOver(shop, transaction);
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
    const { months, branches, counters, price, discount, amount, discountId } = await getPrice(
      shop.id,
      planId,
      code,
      transaction,
    );
    const created = await Payment.create(
      {
        shopId: shop.id,
        months,
        branches,
        counters,
        price,
        discount,
        amount,
        discountId,
        method: 'online',
      },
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
  input: {
    months: number;
    branches: number;
    counters: number;
    amount: number;
    method: PaymentMethod;
    note: string | null;
  },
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
        ...(isDateRestored && {
          maxBranches: payment.branchesBefore ?? shop.maxBranches,
          maxCounters: payment.countersBefore ?? shop.maxCounters,
        }),
      },
      { transaction },
    );
    await closeWhatIsOver(shop, transaction);
    return { payment, isDateRestored };
  });

export const setExtraCounters = (shopId: string, extraCounters: number): Promise<void> =>
  sequelize.transaction(async (transaction) => {
    const [changed] = await Shop.update({ extraCounters }, { where: { id: shopId }, transaction });
    if (changed === 0) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
    await closeWhatIsOver(await lockShop(shopId, transaction), transaction);
  });

/** Sets the end of a plan by hand: the end of this day in India. */
export async function setPlanEnd(shopId: string, endsOn: string): Promise<void> {
  const planEndsAt = new Date(`${endsOn}T23:59:59+05:30`);
  const [changed] = await Shop.update({ planEndsAt }, { where: { id: shopId } });
  if (changed === 0) throw new AppError(404, 'SHOP_NOT_FOUND', 'Shop not found.');
}
