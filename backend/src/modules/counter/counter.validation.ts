import { z } from 'zod';
import { branchIdSchema } from '../branches/branch.validation';
import { shopIdSchema } from '../shops/shop.validation';

export const registerDeviceSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(50, 'Name is too long.'),
  branchId: branchIdSchema.default(null),
  /** The counter phone that stops, when the plan allows no more. */
  replaceId: z.uuid().nullable().default(null),
});

/** The owner makes a link for a staff phone. */
export const createStaffLinkSchema = registerDeviceSchema.omit({ name: true });

export const staffTokenSchema = z.object({ token: z.string().min(1).max(200) });

export const acceptStaffLinkSchema = staffTokenSchema.extend(registerDeviceSchema.pick({ name: true }).shape);

export const staffLinkParamsSchema = shopIdSchema.extend({ linkId: z.uuid() });

export const billQrIdSchema = z.object({ id: z.uuid() });

export const deviceParamsSchema = shopIdSchema.extend({ deviceId: z.uuid() });
