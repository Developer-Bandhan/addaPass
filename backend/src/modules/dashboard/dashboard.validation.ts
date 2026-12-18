import { z } from 'zod';
import { shopIdSchema } from '../shops/shop.validation';
import { CUSTOMER_FILTERS, CUSTOMER_SORTS } from './dashboard.service';

export const customerQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  filter: z.enum(CUSTOMER_FILTERS).default('all'),
  sort: z.enum(CUSTOMER_SORTS).default('recent'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export const customerParamsSchema = shopIdSchema.extend({ customerId: z.uuid() });

export const adjustSchema = z.object({
  delta: z.union([z.literal(1), z.literal(-1)]),
  reason: z.string().trim().min(1, 'Enter a reason.').max(200, 'Please make this shorter.'),
});
