import { z } from 'zod';
import { phoneSchema } from '../../utils/phone';
import { shopIdSchema } from '../shops/shop.validation';
import { DISCOUNT_KINDS, MANUAL_METHODS } from './billing.model';

const whole = (min: number, max: number, message: string) =>
  z.number(message).int(message).min(min, message).max(max, message);

const months = whole(1, 60, 'Choose between 1 and 60 months.');
const branches = whole(1, 50, 'Choose between 1 and 50 branches.');
const counters = whole(1, 100, 'Choose between 1 and 100 counter phones.');
const MAX_RUPEES = 1_000_000;
const price = whole(1, MAX_RUPEES, 'Enter a price in whole rupees.');
/** A day like "2026-12-31". Dates that do not exist are refused. */
const day = z.iso.date('Choose a date.');

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 letters and numbers, without spaces.');

// --- owner ---

export const buySchema = z.object({
  planId: z.uuid(),
  /** A wrong code gets the normal "does not work" answer, whatever was typed. */
  code: z.string().trim().toUpperCase().max(50).nullable().transform((text) => text || null),
});

export const paymentParamsSchema = shopIdSchema.extend({ paymentId: z.uuid() });

export const completeSchema = z.object({ proof: z.unknown() });

// --- admin ---

export const idSchema = z.object({ id: z.uuid() });

export const settingsSchema = z.object({
  trialDays: whole(0, 365, 'Choose between 0 and 365 days.'),
  trialBranches: branches.optional(),
  trialCounters: counters.optional(),
  graceDays: whole(0, 60, 'Choose between 0 and 60 days.'),
  supportPhone: phoneSchema.nullable(),
});

export const planSchema = z
  .object({
    months,
    price,
    branches: branches.default(1),
    counters: counters.default(1),
    oldPrice: price.nullable(),
    label: z.string().trim().min(1).max(30, 'Please make this shorter.').nullable(),
    isActive: z.boolean(),
    isPopular: z.boolean().default(false),
  })
  .refine((plan) => plan.oldPrice === null || plan.oldPrice > plan.price, {
    path: ['oldPrice'],
    message: 'The old price must be higher than the price.',
  });

export const discountSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a name.').max(60, 'Please make this shorter.'),
    code: code.nullable(),
    kind: z.enum(DISCOUNT_KINDS),
    value: whole(1, MAX_RUPEES, 'Enter how much the discount is.'),
    endsOn: day.nullable(),
    maxUses: whole(1, MAX_RUPEES, 'Enter a number from 1.').nullable(),
    isFirstOnly: z.boolean(),
    isActive: z.boolean(),
    /** null: every plan. Otherwise the plans it works for. */
    planIds: z
      .array(z.uuid())
      .min(1, 'Choose at least one plan.')
      .max(50)
      .transform((ids) => [...new Set(ids)])
      .nullable()
      .default(null),
  })
  .refine((discount) => discount.kind !== 'percent' || discount.value <= 100, {
    path: ['value'],
    message: 'A discount cannot be more than 100%.',
  });

export const manualPaymentSchema = z.object({
  months,
  branches: branches.default(1),
  counters: counters.default(1),
  amount: whole(0, MAX_RUPEES, 'Enter the amount in whole rupees.'),
  method: z.enum(MANUAL_METHODS),
  note: z.string().trim().max(200, 'Please make this shorter.').nullable().transform((text) => text || null),
});

export const extraCountersSchema = z.object({
  extraCounters: whole(0, 100, 'Choose between 0 and 100 counter phones.'),
});

export const planEndSchema = z.object({
  endsOn: day,
  reason: z.string().trim().min(1, 'Enter a reason.').max(200, 'Please make this shorter.'),
});

export const PAYMENT_FILTERS = ['paid', 'unfinished', 'cancelled', 'all'] as const;

export const paymentQuerySchema = z.object({
  shopId: z.uuid().optional(),
  search: z.string().trim().max(100).default(''),
  filter: z.enum(PAYMENT_FILTERS).default('paid'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
export type PlanInput = z.infer<typeof planSchema>;
export type DiscountInput = z.infer<typeof discountSchema>;
export type PaymentQuery = z.infer<typeof paymentQuerySchema>;
