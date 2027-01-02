import type { Request, RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import type { Shop } from '../shops/shop.model';
import { getOwnedShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { toBranchDtos } from './branch.dto';
import * as branchService from './branch.service';
import { addBranchSchema, branchParamsSchema, saveBranchSchema } from './branch.validation';

const ownedShop = (req: Request) =>
  getOwnedShop(currentOwner(req).id, shopIdSchema.parse(req.params).shopId);

const toDto = async (shop: Shop) => ({
  branches: await toBranchDtos(shop),
  limit: branchService.limitsOf(shop).branches,
});

export const listBranches: RequestHandler = async (req, res) => {
  res.json(await toDto(await ownedShop(req)));
};

export const addBranch: RequestHandler = async (req, res) => {
  const shop = await ownedShop(req);
  await branchService.addBranch(shop.id, addBranchSchema.parse(req.body));
  res.status(201).json(await toDto(shop));
};

export const saveBranch: RequestHandler = async (req, res) => {
  const { branchId } = branchParamsSchema.parse(req.params);
  const shop = await ownedShop(req);
  await branchService.saveBranch(shop.id, branchId, saveBranchSchema.parse(req.body));
  res.json(await toDto(await shop.reload()));
};
