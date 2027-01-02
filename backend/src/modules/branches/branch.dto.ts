import type { Shop } from '../shops/shop.model';
import { allBranches, type BranchInfo } from './branch.service';
import { branchKey } from './branch.validation';

/** What a customer gets to say in which branch they are. Never the saved places. */
export const toBranchChoices = (branches: BranchInfo[]) =>
  branches.map(({ id, name, address }) => ({ id: branchKey(id), name, address }));

/** For the owner only: it has the places of the branches. */
export const toBranchDtos = async (shop: Shop) =>
  (await allBranches(shop)).map((branch) => ({ ...branch, id: branchKey(branch.id) }));
