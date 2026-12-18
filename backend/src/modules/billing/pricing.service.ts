import { QueryTypes, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { Plan, type DiscountKind } from './billing.model';

interface UsableDiscount {
  id: string;
  title: string;
  code: string | null;
  kind: DiscountKind;
  value: number;
}

/**
 * Discounts that can be used now: the ones for everybody, and the one with this code.
 * A shop can use each code once. Without a shop (on the website) all shops count as new.
 */
const findDiscounts = (
  shopId: string | null,
  code: string | null,
  transaction?: Transaction,
): Promise<UsableDiscount[]> =>
  sequelize.query<UsableDiscount>(
    `SELECT d.id, d.title, d.code, d.kind, d.value
     FROM discounts d
     WHERE d.is_active AND (d.code IS NULL OR d.code = :code)
       AND (d.ends_on IS NULL OR d.ends_on >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
       AND (d.max_uses IS NULL OR d.max_uses > (
         SELECT count(*) FROM payments p WHERE p.discount_id = d.id AND p.status = 'paid'))
       AND NOT (d.is_first_only AND EXISTS (
         SELECT 1 FROM payments p WHERE p.shop_id = :shopId AND p.status = 'paid'))
       AND NOT (d.code IS NOT NULL AND EXISTS (
         SELECT 1 FROM payments p
         WHERE p.shop_id = :shopId AND p.discount_id = d.id AND p.status = 'paid'))`,
    { replacements: { shopId, code }, type: QueryTypes.SELECT, transaction },
  );

const moneyOff = (price: number, { kind, value }: UsableDiscount): number =>
  Math.min(price, kind === 'percent' ? Math.round((price * value) / 100) : value);

export interface Price {
  planId: string;
  months: number;
  price: number;
  /** Money off, in rupees */
  discount: number;
  /** What the owner pays */
  amount: number;
  discountId: string | null;
  discountTitle: string | null;
}

/** The price with the discount that saves the most. */
function priceWith(plan: Plan, discounts: UsableDiscount[]): Price {
  const best = discounts
    .map((d) => ({ ...d, off: moneyOff(plan.price, d) }))
    .sort((a, b) => b.off - a.off)[0];
  const discount = best?.off ?? 0;
  return {
    planId: plan.id,
    months: plan.months,
    price: plan.price,
    discount,
    amount: plan.price - discount,
    discountId: best?.id ?? null,
    discountTitle: best?.title ?? null,
  };
}

/** The plans on sale, shortest first. For one shop, or for everybody on the website. */
export async function listPrices(shopId: string | null) {
  const [plans, discounts] = await Promise.all([
    Plan.findAll({ where: { isActive: true }, order: [['months', 'ASC'], ['price', 'ASC']] }),
    findDiscounts(shopId, null),
  ]);
  return plans.map((plan) => ({
    ...priceWith(plan, discounts),
    oldPrice: plan.oldPrice,
    label: plan.label,
  }));
}

/** The price of one plan for one shop. Always worked out here, never taken from the browser. */
export async function getPrice(
  shopId: string,
  planId: string,
  code: string | null,
  transaction?: Transaction,
): Promise<Price> {
  const plan = await Plan.findOne({ where: { id: planId, isActive: true }, transaction });
  if (!plan) throw new AppError(404, 'PLAN_NOT_FOUND', 'This plan is not available any more.');
  const discounts = await findDiscounts(shopId, code, transaction);
  if (code && !discounts.some((d) => d.code === code)) {
    throw new AppError(400, 'WRONG_CODE', 'This code does not work, or you have used it already.');
  }
  return priceWith(plan, discounts);
}
