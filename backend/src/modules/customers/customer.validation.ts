import { z } from 'zod';
import { phoneSchema } from '../../utils/phone';
import { otpCodeSchema } from '../otp/otp.validation';
import { joinTargetSchema } from '../visits/visit.validation';

export const joinSchema = joinTargetSchema.extend({
  name: z.string().trim().min(1, 'Enter your name.').max(100, 'Name is too long.'),
  phone: phoneSchema,
  code: otpCodeSchema,
});

export const requestOtpSchema = z.object({ phone: phoneSchema });

export const loginSchema = z.object({ phone: phoneSchema, code: otpCodeSchema });
