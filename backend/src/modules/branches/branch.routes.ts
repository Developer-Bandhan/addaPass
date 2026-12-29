import { Router } from 'express';
import { requireOwner } from '../../middleware/require-owner';
import { addBranch, listBranches, saveBranch } from './branch.controller';

/** /api/shops/:shopId/branches */
export const branchRoutes = Router({ mergeParams: true });

branchRoutes.use(requireOwner);
branchRoutes.get('/', listBranches);
branchRoutes.post('/', addBranch);
branchRoutes.patch('/:branchId', saveBranch);
