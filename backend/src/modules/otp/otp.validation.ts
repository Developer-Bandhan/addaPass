import { z } from 'zod';

export const otpCodeSchema = z.string().regex(/^\d{4}$/, 'Enter the 4-digit OTP.');

/** The admin's switch between the fixed test code and real SMS. */
export const otpModeSchema = z.object({ useTestCode: z.boolean() });
