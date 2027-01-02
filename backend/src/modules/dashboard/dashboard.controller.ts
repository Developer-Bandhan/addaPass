import type { Request, RequestHandler } from 'express';
import { currentOwner } from '../../middleware/require-owner';
import { branchFilterSchema } from '../branches/branch.validation';
import { getOwnedShop } from '../shops/shop.service';
import { shopIdSchema } from '../shops/shop.validation';
import { adjustCount } from '../visits/adjustment.service';
import * as dashboardService from './dashboard.service';
import { adjustSchema, customerParamsSchema, customerQuerySchema, statsQuerySchema } from './dashboard.validation';
import { getStats as readStats } from './stats.service';
import { toCsv, toVCard } from './export.service';

/** The shop in the URL, but only if it belongs to the logged-in owner. */
const ownedShop = (req: Request) =>
  getOwnedShop(currentOwner(req).id, shopIdSchema.parse(req.params).shopId);

export const getToday: RequestHandler = async (req, res) => {
  const { branch } = branchFilterSchema.parse(req.query);
  const shop = await ownedShop(req);
  res.json({ today: await dashboardService.getToday(shop.id, branch) });
};

/** Numbers for today, one past day, or the last 7, 14 or 30 days. */
export const getStats: RequestHandler = async (req, res) => {
  const period = statsQuerySchema.parse(req.query);
  const { branch } = branchFilterSchema.parse(req.query);
  const shop = await ownedShop(req);
  res.json({ stats: await readStats(shop.id, period, branch) });
};

export const listCustomers: RequestHandler = async (req, res) => {
  const query = customerQuerySchema.parse(req.query);
  const shop = await ownedShop(req);
  const { customers, total } = await dashboardService.searchCustomers(shop.id, query);
  res.json({ customers, total, pageSize: dashboardService.CUSTOMERS_PER_PAGE });
};

export const adjustCustomer: RequestHandler = async (req, res) => {
  const { customerId } = customerParamsSchema.parse(req.params);
  const { delta, reason } = adjustSchema.parse(req.body);
  const shop = await ownedShop(req);
  const membership = await adjustCount({
    shop,
    customerId,
    ownerId: currentOwner(req).id,
    delta,
    reason,
  });
  res.json({ count: membership.currentCount });
};

export const exportCsv: RequestHandler = async (req, res) => {
  const shop = await ownedShop(req);
  const customers = await dashboardService.listAllCustomers(shop.id);
  res.attachment('customers.csv').type('text/csv').send(toCsv(customers));
};

export const exportVCard: RequestHandler = async (req, res) => {
  const shop = await ownedShop(req);
  const customers = await dashboardService.listAllCustomers(shop.id);
  res.attachment('customers.vcf').type('text/vcard').send(toVCard(customers, shop.name));
};
