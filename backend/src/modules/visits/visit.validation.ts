import { z } from 'zod';

export const shopNotificationsSchema = z.object({ on: z.boolean() });

export const scanSchema = z.object({ shopId: z.uuid(), token: z.string().max(200) });

/** Where a customer joins from. Shared by new and existing customers. */
export const joinTargetSchema = z.object({
  shopId: z.uuid(),
  source: z.enum(['scan', 'poster']),
});
