import { z } from 'zod';

export const otpCodeSchema = z.string().regex(/^\d{4}$/, 'Enter the 4-digit OTP.');
