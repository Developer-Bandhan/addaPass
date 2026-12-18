import { z } from 'zod';
import { FEEDBACK_KINDS } from './feedback.model';

export const sendFeedbackSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS, 'Choose what it is about.'),
  message: z
    .string()
    .trim()
    .min(5, 'Please write a little more.')
    .max(1000, 'Please make this shorter.'),
  page: z.string().trim().max(200).regex(/^\//).nullable().default(null),
});

export const listFeedbackSchema = z.object({
  show: z.enum(['new', 'done', 'all']).default('new'),
});

export const feedbackIdSchema = z.object({ feedbackId: z.uuid() });

export const markDoneSchema = z.object({ done: z.boolean() });

export const feedbackSettingsSchema = z.object({ isOn: z.boolean() });
