import { z } from 'zod';
import { ACTIVITY_TYPES } from './activity.service';
import { CUSTOMER_FILTERS } from './admin-customers.service';
import { SHOP_FILTERS, SHOP_SORTS } from './admin-shops.service';

const page = z.coerce.number().int().min(1).max(100_000).default(1);
const search = z.string().trim().max(100).default('');

export const gateSchema = z.object({ key: z.string().max(100) });

export const loginSchema = z.object({
  password: z.string().min(1, 'Enter the password.').max(200),
  code: z
    .string()
    .regex(/^\d{6}$/, 'Enter the 6-digit code.')
    .nullable(),
});

export const shopQuerySchema = z.object({
  search,
  filter: z.enum(SHOP_FILTERS).default('all'),
  sort: z.enum(SHOP_SORTS).default('newest'),
  page,
});

export const customerQuerySchema = z.object({
  search,
  filter: z.enum(CUSTOMER_FILTERS).default('all'),
  page,
});

export const customerIdSchema = z.object({ customerId: z.uuid() });

export const activityQuerySchema = z.object({
  shopId: z.uuid().optional(),
  customerId: z.uuid().optional(),
  type: z.enum(ACTIVITY_TYPES).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

/** Why the admin turns a shop off. Only the admin sees it, in the shop page and in Activity. */
export const turnOffSchema = z.object({
  reason: z.string().trim().min(1, 'Enter a reason.').max(200, 'Please make this shorter.'),
});
