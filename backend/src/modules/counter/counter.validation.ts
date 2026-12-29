import { z } from 'zod';
import { branchIdSchema } from '../branches/branch.validation';
import { shopIdSchema } from '../shops/shop.validation';

export const registerDeviceSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(50, 'Name is too long.'),
  branchId: branchIdSchema.default(null),
  /** The counter phone that stops, when the plan allows no more. */
  replaceId: z.uuid().nullable().default(null),
});

export const billQrIdSchema = z.object({ id: z.uuid() });

export const deviceParamsSchema = shopIdSchema.extend({ deviceId: z.uuid() });
