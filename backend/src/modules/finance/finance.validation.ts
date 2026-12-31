import { z } from 'zod';

const day = z.iso.date('Choose a date.');

export const PERIODS = ['day', 'month', 'year', 'all'] as const;

export const reportQuerySchema = z.object({
  period: z.enum(PERIODS),
  /** Any day inside the period */
  date: day,
  shopId: z.uuid().optional(),
});

export const expenseSchema = z.object({
  kind: z.enum(['recharge', 'other']),
  amount: z
    .number('Enter the amount in rupees.')
    .min(0.01, 'Enter the amount in rupees.')
    .max(1_000_000, 'This amount is too high.')
    .transform((rupees) => Math.round(rupees * 100) / 100),
  spentOn: day,
  note: z.string().trim().max(200, 'Please make this shorter.').nullable().transform((text) => text || null),
});

export const expenseIdSchema = z.object({ id: z.uuid() });

export type ReportQuery = z.infer<typeof reportQuerySchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
