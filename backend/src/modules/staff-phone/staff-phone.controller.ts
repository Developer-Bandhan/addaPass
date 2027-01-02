import type { Request, RequestHandler } from 'express';
import { branchNames } from '../branches/branch.service';
import { counterCookie } from '../counter/counter-cookie';
import { getStaffPhone } from '../counter/counter-device.service';
import * as redemptionService from '../redemptions/redemption.service';
import * as requestService from '../visit-requests/visit-request.service';
import { idSchema } from './staff-phone.validation';

const staffPhone = (req: Request) => getStaffPhone(counterCookie.read(req));

/** The owner's list shows only these digits too, so the full number never leaves the server. */
const lastDigits = (phone: string) => phone.slice(-4);

export const listRequests: RequestHandler = async (req, res) => {
  const cookie = counterCookie.read(req);
  const { shop, branchId } = await getStaffPhone(cookie);
  counterCookie.set(res, cookie!); // a phone in daily use never gets logged out
  const [visits, tickets, names] = await Promise.all([
    requestService.listForShop(shop.id, branchId),
    redemptionService.listForShop(shop.id, branchId),
    branchNames(shop, [branchId]),
  ]);
  res.set('Cache-Control', 'no-store').json({
    branchName: names.get(branchId),
    visits: visits.map(({ id, customer, createdAt }) => ({
      id,
      customerName: customer.name,
      customerPhone: lastDigits(customer.phone),
      createdAt,
    })),
    tickets: tickets.map(({ id, customer, rewardText, createdAt }) => ({
      id,
      customerName: customer.name,
      customerPhone: lastDigits(customer.phone),
      rewardText: rewardText ?? shop.rewardText,
      createdAt,
    })),
  });
};

const answer =
  (decide: typeof requestService.acceptRequest): RequestHandler =>
  async (req, res) => {
    const phone = await staffPhone(req);
    const { id } = idSchema.parse(req.params);
    const by = { deviceId: phone.id, branchId: phone.branchId };
    res.json({ status: await decide(phone.shop, id, by) });
  };

export const accept = answer(requestService.acceptRequest);
export const reject = answer(requestService.rejectRequest);

export const giveItem: RequestHandler = async (req, res) => {
  const phone = await staffPhone(req);
  const { id } = idSchema.parse(req.params);
  await redemptionService.give({ id, shopId: phone.shop.id, branchId: phone.branchId }, 'list', phone.id);
  res.json({ ok: true });
};
