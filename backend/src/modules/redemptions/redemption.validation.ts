import { z } from 'zod';

export const redemptionIdSchema = z.object({ redemptionId: z.uuid() });
