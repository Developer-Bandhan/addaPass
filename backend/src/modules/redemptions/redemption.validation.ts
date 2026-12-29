import { z } from 'zod';
import { scanSchema } from '../visits/visit.validation';

/** The token is needed only at shops with the counter QR. */
export const redeemSchema = scanSchema.partial({ token: true });

export const redemptionIdSchema = z.object({ redemptionId: z.uuid() });
