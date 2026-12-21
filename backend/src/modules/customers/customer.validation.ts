import { z } from 'zod';
import { phoneSchema } from '../../utils/phone';
import { otpCodeSchema } from '../otp/otp.validation';
import { joinTargetSchema } from '../visits/visit.validation';

export const joinSchema = joinTargetSchema.extend({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Name is too long.'),
  phone: phoneSchema,
  code: otpCodeSchema,
});

/** shopId: the shop being joined, only for the SMS numbers in the admin panel. */
export const requestOtpSchema = z.object({ phone: phoneSchema, shopId: z.uuid().optional() });

export const loginSchema = z.object({ phone: phoneSchema, code: otpCodeSchema });
