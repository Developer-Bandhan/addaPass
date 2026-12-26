import { z } from 'zod';

/** The token is needed only at shops with the changing counter QR. */
export const redeemSchema = z.object({ shopId: z.uuid(), token: z.string().max(200).optional() });

export const redemptionIdSchema = z.object({ redemptionId: z.uuid() });
