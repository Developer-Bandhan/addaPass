import { z } from 'zod';
import { shopIdSchema, visitFields } from '../shops/shop.validation';

export const MAIN = 'main';

const name = z.string().trim().min(1, 'Enter the branch name.').max(60, 'Please make this shorter.');
const address = z
  .string()
  .trim()
  .max(200, 'Please make this shorter.')
  .nullable()
  .transform((text) => text || null);

export const addBranchSchema = z.object({ name, address: address.default(null) });

export const saveBranchSchema = z
  .object({ name, address, isOpen: z.boolean(), ...visitFields })
  .partial();

/** "main" is the first branch, which has no id. */
export const branchIdSchema = z
  .union([z.literal(MAIN), z.uuid()])
  .transform((id) => (id === MAIN ? null : id));

/** ?branch=main or an id: only this branch. Nothing: all of them. */
export const branchFilterSchema = z.object({ branch: branchIdSchema.optional() });

/** The same id, as the apps get it. */
export const branchKey = (id: string | null): string => id ?? MAIN;

export const branchParamsSchema = shopIdSchema.extend({ branchId: branchIdSchema });

export type AddBranchInput = z.infer<typeof addBranchSchema>;
export type SaveBranchInput = z.infer<typeof saveBranchSchema>;
