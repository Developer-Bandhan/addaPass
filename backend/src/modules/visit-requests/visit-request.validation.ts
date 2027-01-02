import { z } from 'zod';
import { branchIdSchema } from '../branches/branch.validation';

export const positionSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0),
});

export const requestVisitSchema = z.object({
  shopId: z.uuid(),
  position: positionSchema,
  /** The customer's answer, when the place alone did not say which branch it is. */
  branchId: branchIdSchema.optional(),
});

export const requestParamsSchema = z.object({ shopId: z.uuid(), requestId: z.uuid() });
