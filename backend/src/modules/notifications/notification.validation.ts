import { z } from 'zod';
import { uploadUrlPattern } from '../uploads/upload.service';

// The server sends requests to this address, so only real push services are allowed.
const PUSH_SERVICE =
  /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|google\.com|mozilla\.com|windows\.com|apple\.com)\//;

export const subscribeSchema = z.object({
  endpoint: z.string().max(1000).regex(PUSH_SERVICE, 'Unknown push service.'),
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{80,100}=*$/),
    auth: z.string().regex(/^[\w-]{20,30}=*$/),
  }),
});

const audienceFields = {
  audience: z.enum(['all', 'inactive', 'one_away']),
  days: z.coerce.number('Enter the number of days.').int().min(1).max(365).default(15),
};

export const audienceSchema = z.object(audienceFields);

export const offerSchema = z.object({
  ...audienceFields,
  title: z.string().trim().min(1, 'Enter a title.').max(50, 'Please make this shorter.'),
  body: z.string().trim().min(1, 'Enter a message.').max(200, 'Please make this shorter.'),
  imageUrl: z
    .string()
    .regex(uploadUrlPattern, 'Please upload the picture again.')
    .nullable()
    .default(null),
});

export const comebackSchema = z.object({
  days: z.union([z.literal(7), z.literal(14), z.literal(21), z.literal(30)]).nullable(),
  title: z.string().trim().min(1, 'Enter a title.').max(50, 'Please make this shorter.'),
  body: z.string().trim().min(1, 'Enter a message.').max(200, 'Please make this shorter.'),
});

const rewardAlert = z.object({
  on: z.boolean(),
  title: z.string().trim().min(1, 'Enter a title.').max(50, 'Please make this shorter.'),
  body: z.string().trim().min(1, 'Enter a message.').max(150, 'Please make this shorter.'),
});

export const rewardAlertsSchema = z.object({ two: rewardAlert, one: rewardAlert, ready: rewardAlert });

export const notificationIdSchema = z.object({ notificationId: z.uuid() });
