import { z } from 'zod';
import { shopIdSchema } from '../shops/shop.validation';

export const registerDeviceSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(50, 'Name is too long.'),
});

export const billQrIdSchema = z.object({ id: z.uuid() });

export const deviceParamsSchema = shopIdSchema.extend({ deviceId: z.uuid() });
