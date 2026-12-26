import { z } from 'zod';

export const requestVisitSchema = z.object({
  shopId: z.uuid(),
  position: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().min(0),
  }),
});

export const requestParamsSchema = z.object({ shopId: z.uuid(), requestId: z.uuid() });
