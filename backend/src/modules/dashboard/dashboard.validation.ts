import { z } from 'zod';
import { shopIdSchema } from '../shops/shop.validation';
import { CUSTOMER_FILTERS, CUSTOMER_SORTS } from './dashboard.service';
import { indiaToday, type StatsPeriod } from './stats.service';

export const customerQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  filter: z.enum(CUSTOMER_FILTERS).default('all'),
  sort: z.enum(CUSTOMER_SORTS).default('recent'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

/** ?last=7, 14 or 30, or ?date=YYYY-MM-DD for one day. Nothing: today. */
export const statsQuerySchema = z
  .object({
    last: z.enum(['7', '14', '30']).optional(),
    date: z.iso.date('Choose a correct date.').optional(),
  })
  .transform(({ last, date }): StatsPeriod =>
    last
      ? { kind: 'last', days: Number(last) as 7 | 14 | 30 }
      : { kind: 'day', date: date ?? indiaToday() },
  );

export const customerParamsSchema = shopIdSchema.extend({ customerId: z.uuid() });

export const adjustSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]),
  reason: z.string().trim().min(1, 'Enter a reason.').max(200, 'Please make this shorter.'),
});
