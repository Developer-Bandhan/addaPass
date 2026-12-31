import { Op, QueryTypes, UniqueConstraintError, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';
import { TODAY_START_SQL } from '../../utils/indian-time';
import { containsPattern } from '../../utils/like';
import {
  AdminAction,
  BillingSettings,
  Discount,
  Plan,
  type PaymentMethod,
  type PaymentStatus,
} from './billing.model';
import type {
  DiscountInput,
  PaymentQuery,
  PlanInput,
  SettingsInput,
} from './billing.validation';
import { paymentProvider } from './payment.provider';
import { getSettings, PLAN_STATUS_SQL, type PlanStatus } from './subscription.service';

export const logAction = (
  shopId: string | null,
  text: string,
  transaction?: Transaction,
): Promise<AdminAction> => AdminAction.create({ shopId, text: text.slice(0, 300) }, { transaction });

/** Everything on the "Plans and offers" page. */
export async function getSetup() {
  const [settings, plans, discounts, uses] = await Promise.all([
    getSettings(),
    Plan.findAll({ order: [['branches', 'ASC'], ['months', 'ASC'], ['price', 'ASC']] }),
    Discount.findAll({ order: [['createdAt', 'DESC']] }),
    sequelize.query<{ id: string; uses: number }>(
      `SELECT discount_id AS id, count(*)::int AS uses FROM payments
       WHERE status = 'paid' AND discount_id IS NOT NULL GROUP BY 1`,
      { type: QueryTypes.SELECT },
    ),
  ]);
  const usesOf = new Map(uses.map((row) => [row.id, row.uses]));
  return {
    settings: {
      trialDays: settings.trialDays,
      trialBranches: settings.trialBranches,
      trialCounters: settings.trialCounters,
      graceDays: settings.graceDays,
      supportPhone: settings.supportPhone,
    },
    plans: plans.map(({ id, months, price, branches, counters, oldPrice, label, isActive, isPopular }) => ({
      id,
      months,
      price,
      branches,
      counters,
      oldPrice,
      label,
      isActive,
      isPopular,
    })),
    discounts: discounts.map((d) => ({ ...d.toJSON(), uses: usesOf.get(d.id) ?? 0 })),
    /** The name of the payment gateway, or null when owners cannot pay online. */
    onlinePayment: paymentProvider?.name ?? null,
    /** Razorpay with test keys: owners can pay, but no real money moves. */
    isTestKeys: env.paymentProvider === 'razorpay' && env.razorpay.keyId.startsWith('rzp_test_'),
  };
}

export async function saveSettings(input: SettingsInput): Promise<void> {
  await BillingSettings.update(input, { where: { id: 1 } });
  await logAction(
    null,
    `Changed the rules: ${input.trialDays} free days, ${input.graceDays} more days to pay`,
  );
}

const notFound = () => new AppError(404, 'NOT_THERE', 'This was deleted already.');

const planText = (plan: PlanInput) =>
  `${plan.months} months for ₹${plan.price}, ${plan.branches} branches, ${plan.counters} counter phones${plan.isActive ? '' : ' (off)'}${plan.isPopular ? ', most popular' : ''}`;

/** Saves a plan. A plan marked popular takes the mark from the plan with the same branches that had it, in the same transaction. */
async function writePlan(id: string | null, input: PlanInput): Promise<void> {
  // Two saves at the same moment that both mark a plan: the index lets only one through.
  try {
    await writePlanOnce(id, input);
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err;
    throw new AppError(409, 'POPULAR_TAKEN', 'Another plan was just marked as most popular. Please try again.');
  }
}

async function writePlanOnce(id: string | null, input: PlanInput): Promise<void> {
  await sequelize.transaction(async (transaction) => {
    if (input.isPopular) {
      await Plan.update(
        { isPopular: false },
        { where: { isPopular: true, branches: input.branches, ...(id ? { id: { [Op.ne]: id } } : {}) }, transaction },
      );
    }
    if (!id) {
      await Plan.create(input, { transaction });
      return;
    }
    const [changed] = await Plan.update(input, { where: { id }, transaction });
    if (changed === 0) throw notFound();
  });
}

export async function addPlan(input: PlanInput): Promise<void> {
  await writePlan(null, input);
  await logAction(null, `Added the plan ${planText(input)}`);
}

export async function savePlan(id: string, input: PlanInput): Promise<void> {
  await writePlan(id, input);
  await logAction(null, `Changed a plan to ${planText(input)}`);
}

/** Payments keep their own copy of the months and the price, so nothing else changes. */
export async function deletePlan(id: string): Promise<void> {
  const plan = await Plan.findByPk(id);
  if (!plan) throw notFound();
  await plan.destroy();
  await logAction(null, `Deleted the plan ${planText(plan)}`);
}

async function withFreeCode<T>(save: () => Promise<T>): Promise<T> {
  try {
    return await save();
  } catch (err) {
    if (!(err instanceof UniqueConstraintError)) throw err;
    throw new AppError(409, 'CODE_EXISTS', 'Another offer has this code already.');
  }
}

const discountText = (d: DiscountInput) =>
  `"${d.title}", ${d.kind === 'percent' ? `${d.value}%` : `₹${d.value}`} off${
    d.planIds ? `, ${d.planIds.length} ${d.planIds.length === 1 ? 'plan' : 'plans'}` : ''
  }${d.isActive ? '' : ' (off)'}`;

/** The plans an offer is for must exist, so a typing mistake cannot make an offer for no plan. */
async function checkPlans({ planIds }: DiscountInput): Promise<void> {
  if (planIds === null) return;
  const found = await Plan.count({ where: { id: planIds } });
  if (found !== planIds.length) {
    throw new AppError(400, 'PLAN_NOT_FOUND', 'One of these plans was deleted. Please choose again.');
  }
}

export async function addDiscount(input: DiscountInput): Promise<void> {
  await checkPlans(input);
  await withFreeCode(() => Discount.create(input));
  await logAction(null, `Added the offer ${discountText(input)}`);
}

export async function saveDiscount(id: string, input: DiscountInput): Promise<void> {
  await checkPlans(input);
  const [changed] = await withFreeCode(() => Discount.update(input, { where: { id } }));
  if (changed === 0) throw notFound();
  await logAction(null, `Changed the offer ${discountText(input)}`);
}

export async function deleteDiscount(id: string): Promise<void> {
  const discount = await Discount.findByPk(id);
  if (!discount) throw notFound();
  await discount.destroy();
  await logAction(null, `Deleted the offer "${discount.title}"`);
}

export interface BillingSummary {
  /** Money received since the first day of this month in India */
  thisMonth: number;
  total: number;
  statuses: Record<PlanStatus, number>;
}

export async function getSummary(): Promise<BillingSummary> {
  const [[money], rows] = await Promise.all([
    sequelize.query<{ thisMonth: number; total: number }>(
      `SELECT COALESCE(sum(amount), 0)::int AS total,
              COALESCE(sum(amount) FILTER (WHERE paid_at >=
                date_trunc('month', ${TODAY_START_SQL} AT TIME ZONE 'Asia/Kolkata')
                  AT TIME ZONE 'Asia/Kolkata'), 0)::int AS "thisMonth"
       FROM payments WHERE status = 'paid'`,
      { type: QueryTypes.SELECT },
    ),
    sequelize.query<{ status: PlanStatus; shops: number }>(
      `SELECT ${PLAN_STATUS_SQL} AS status, count(*)::int AS shops FROM shops s GROUP BY 1`,
      { type: QueryTypes.SELECT },
    ),
  ]);
  const statuses = { trial: 0, active: 0, due: 0, stopped: 0 };
  for (const { status, shops } of rows) statuses[status] = shops;
  return { ...money!, statuses };
}

/** Shops whose plan ended and that are in their extra days to pay: the admin may call them. */
export async function countDueShops(): Promise<number> {
  const [row] = await sequelize.query<{ shops: number }>(
    `SELECT count(*)::int AS shops FROM shops s WHERE ${PLAN_STATUS_SQL} = 'due'`,
    { type: QueryTypes.SELECT },
  );
  return row!.shops;
}

export interface PaymentRow {
  id: string;
  shopId: string;
  shopName: string;
  logoUrl: string | null;
  ownerName: string;
  months: number;
  branches: number;
  counters: number;
  discount: number;
  discountTitle: string | null;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  note: string | null;
  endsAfter: Date | null;
  at: Date;
}

const PAYMENTS_PER_PAGE = 20;

const FILTER_SQL: Record<PaymentQuery['filter'], string> = {
  all: '',
  paid: "AND p.status = 'paid'",
  unfinished: "AND p.status IN ('pending', 'failed')",
  cancelled: "AND p.status = 'cancelled'",
};

export async function listPayments({ shopId, search, filter, page }: PaymentQuery) {
  const from = `
    FROM payments p
    JOIN shops s ON s.id = p.shop_id
    JOIN owners o ON o.id = s.owner_id
    LEFT JOIN discounts d ON d.id = p.discount_id
    WHERE (s.name ILIKE :pattern OR o.name ILIKE :pattern OR o.phone LIKE :pattern)
      ${shopId ? 'AND p.shop_id = :shopId' : ''} ${FILTER_SQL[filter]}`;
  const replacements = {
    shopId,
    pattern: containsPattern(search),
    limit: PAYMENTS_PER_PAGE,
    offset: (page - 1) * PAYMENTS_PER_PAGE,
  };
  const [payments, [count]] = await Promise.all([
    sequelize.query<PaymentRow>(
      `SELECT p.id, s.id AS "shopId", s.name AS "shopName", s.logo_url AS "logoUrl",
              o.name AS "ownerName", p.months, p.branches, p.counters, p.discount, d.title AS "discountTitle", p.amount,
              p.method, p.status, p.note, p.ends_after AS "endsAfter",
              COALESCE(p.paid_at, p.created_at) AS at
       ${from} ORDER BY at DESC, p.id LIMIT :limit OFFSET :offset`,
      { replacements, type: QueryTypes.SELECT },
    ),
    sequelize.query<{ total: number }>(`SELECT count(*)::int AS total ${from}`, {
      replacements,
      type: QueryTypes.SELECT,
    }),
  ]);
  return { payments, total: count!.total, pageSize: PAYMENTS_PER_PAGE };
}
