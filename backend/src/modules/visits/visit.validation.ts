import { z } from 'zod';

export const shopNotificationsSchema = z.object({ on: z.boolean() });

export const scanSchema = z.object({
  shopId: z.uuid(),
  token: z.string().max(200),
  /** A random word the phone keeps, so that one phone's second scan of a bill QR is not refused. */
  phoneKey: z.string().min(16).max(64).optional(),
});

/** Where a customer joins from. Shared by new and existing customers. */
export const joinTargetSchema = z.object({
  shopId: z.uuid(),
  source: z.enum(['scan', 'poster']),
});
