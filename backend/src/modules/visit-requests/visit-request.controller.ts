import type { Request, RequestHandler } from 'express';
import { currentCustomer } from '../../middleware/customer-session';
import { currentOwner } from '../../middleware/require-owner';
import { createLimiter } from '../../utils/rate-limit';
import { toBranchChoices } from '../branches/branch.dto';
import { branchNames } from '../branches/branch.service';
import { branchFilterSchema } from '../branches/branch.validation';
import { getOwnedShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { toCardDto, toVisitDto } from '../visits/visit.dto';
import * as requestService from './visit-request.service';
import { requestParamsSchema, requestVisitSchema } from './visit-request.validation';

const requestsPerCustomer = createLimiter('visit-request', 30, 60);

export const requestVisit: RequestHandler = async (req, res) => {
  const { shopId, position, branchId } = requestVisitSchema.parse(req.body);
  const customer = currentCustomer(req);
  await requestsPerCustomer.use(customer.id);
  const result = await requestService.requestVisit(shopId, customer.id, position, branchId);
  res.json(
    result.status === 'choose_branch'
      ? { status: result.status, branches: toBranchChoices(result.branches) }
      : await toVisitDto(result),
  );
};

export const getLatest: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const latest = await requestService.getLatest(shopId, currentCustomer(req).id);
  res.json({
    status: latest.status,
    card: await toCardDto(latest.membership, latest.shop),
    visitGapMinutes: latest.shop.visitGapMinutes,
  });
};

const ownedShop = (req: Request) =>
  getOwnedShop(currentOwner(req).id, shopIdSchema.parse(req.params).shopId);

export const listForShop: RequestHandler = async (req, res) => {
  const { branch } = branchFilterSchema.parse(req.query);
  const shop = await ownedShop(req);
  const requests = await requestService.listForShop(shop.id, branch);
  const names = await branchNames(shop, requests.map((request) => request.branchId));
  res.json({
    requests: requests.map(({ id, customer, createdAt, branchId }) => ({
      id,
      customerName: customer.name,
      customerPhone: customer.phone,
      createdAt,
      branchName: names.get(branchId),
    })),
  });
};

export const accept: RequestHandler = async (req, res) => {
  const { requestId } = requestParamsSchema.parse(req.params);
  res.json({ status: await requestService.acceptRequest(await ownedShop(req), requestId) });
};

export const reject: RequestHandler = async (req, res) => {
  const { requestId } = requestParamsSchema.parse(req.params);
  res.json({ status: await requestService.rejectRequest(await ownedShop(req), requestId) });
};
