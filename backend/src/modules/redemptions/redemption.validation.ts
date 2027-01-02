import { z } from 'zod';
import { branchIdSchema } from '../branches/branch.validation';
import { positionSchema } from '../visit-requests/visit-request.validation';
import { scanSchema } from '../visits/visit.validation';

/**
 * The token is needed only in branches with the counter QR. The position is needed for the printed
 * QR of a shop with more branches, and the branch when the position fits more than one.
 */
export const redeemSchema = scanSchema.partial({ token: true }).extend({
  position: positionSchema.optional(),
  branchId: branchIdSchema.optional(),
});

export const redemptionIdSchema = z.object({ redemptionId: z.uuid() });
