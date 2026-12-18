import { z } from 'zod';

/** A 10-digit Indian mobile number, without +91. */
export const phoneSchema = z
  .string()
  .regex(/^[6-9]\d{9}$/, 'Enter a correct 10-digit mobile number.');
