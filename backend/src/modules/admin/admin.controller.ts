import type { Request, RequestHandler } from 'express';
import { AppError } from '../../utils/app-error';
import { clientIp } from '../../utils/client-ip';
import { createLimiter } from '../../utils/rate-limit';
import { CUSTOMERS_PER_PAGE, searchCustomers } from '../dashboard/dashboard.service';
import { countDueShops, logAction } from '../billing/admin-billing.service';
import { countNewFeedback } from '../feedback/feedback.service';
import { customerQuerySchema as shopCustomerQuerySchema } from '../dashboard/dashboard.validation';
import { deleteAllSessions } from '../owners/owner-session.service';
import { shopIdSchema } from '../shops/shop.validation';
import { listActivity } from './activity.service';
import * as auth from './admin-auth.service';
import { adminCookie, gateCookie } from './admin-cookies';
import * as customerService from './admin-customers.service';
import * as shopService from './admin-shops.service';
import * as statsService from './admin-stats.service';
import { getServerInfo } from './server-info.service';
import type { Admin } from './admin.model';
import {
  activityQuerySchema,
  customerIdSchema,
  customerQuerySchema,
  gateSchema,
  loginSchema,
  shopQuerySchema,
  turnOffSchema,
} from './admin.validation';

const admins = new WeakMap<Request, Admin>();

/** The same answer as for an address that does not exist. */
const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found');

/** Customer names and numbers must not stay in the cache of the browser or of a proxy. */
export const neverCache: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

/** For everyone who did not open the secret link, nothing behind this exists. */
export const requireGate: RequestHandler = async (req, _res, next) => {
  const cookie = gateCookie.read(req);
  const admin = cookie && (await auth.findAdminByGate(cookie));
  if (!admin) throw notFound();
  admins.set(req, admin);
  next();
};

export const requireAdmin: RequestHandler = async (req, _res, next) => {
  const admin = admins.get(req);
  const token = adminCookie.read(req);
  if (!admin || !token || !(await auth.isLoggedIn(admin.id, token))) {
    throw new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');
  }
  next();
};

const gateTries = createLimiter('admin-gate', 20, 15);

/** The secret link. Opened once on each device that the admin uses. */
export const openGate: RequestHandler = async (req, res) => {
  await gateTries.use(clientIp(req));
  const cookie = await auth.openGate(gateSchema.parse(req.params).key);
  if (!cookie) throw notFound();
  gateCookie.set(res, cookie);
  res.redirect('/admin');
};

/** Asked by the Next.js server before it shows a page under /admin. */
export const checkGate: RequestHandler = (_req, res) => {
  res.status(204).end();
};

export const login: RequestHandler = async (req, res) => {
  const { password, code } = loginSchema.parse(req.body);
  const result = await auth.login(admins.get(req)!, password, code);
  if (result.status === 'ok') {
    adminCookie.set(res, result.sessionToken);
    res.json({ status: result.status });
    return;
  }
  res.json(result);
};

export const logout: RequestHandler = async (req, res) => {
  const token = adminCookie.read(req);
  if (token) await auth.logout(token);
  adminCookie.clear(res);
  res.json({ ok: true });
};

export const getMe: RequestHandler = async (req, res) => {
  const otherDevices = await auth.countOtherSessions(admins.get(req)!.id, adminCookie.read(req)!);
  res.json({ ok: true, otherDevices });
};

/** Ends the admin's logins on every other device. */
export const logoutOtherDevices: RequestHandler = async (req, res) => {
  const count = await auth.logoutOthers(admins.get(req)!.id, adminCookie.read(req)!);
  res.json({ count });
};

/** When an owner lost a phone: the owner is logged out everywhere and logs in again with OTP. */
export const turnOffShop: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const { reason } = turnOffSchema.parse(req.body);
  await shopService.setTurnedOff(shopId, reason);
  await logAction(shopId, `Turned the shop off: ${reason}`);
  res.json({ shop: await shopService.getShopDetails(shopId) });
};

export const turnOnShop: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  await shopService.setTurnedOff(shopId, null);
  await logAction(shopId, 'Turned the shop on again');
  res.json({ shop: await shopService.getShopDetails(shopId) });
};

/** Deletes the shop for good. The service writes it in Activity. */
export const deleteShop: RequestHandler = async (req, res) => {
  await shopService.deleteShop(shopIdSchema.parse(req.params).shopId);
  res.json({ ok: true });
};

export const logoutShopOwner: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const shop = await shopService.getShopDetails(shopId);
  const count = await deleteAllSessions(shop.ownerId);
  await logAction(shopId, `Logged the owner out on all phones (${count})`);
  res.json({ count });
};

/** The numbers next to the admin menu: things that wait for the admin. */
export const getBadges: RequestHandler = async (_req, res) => {
  const [feedback, paymentsDue] = await Promise.all([countNewFeedback(), countDueShops()]);
  res.json({ feedback, paymentsDue });
};

/** Disk, uploads and database size, for the Settings page. */
export const getServer: RequestHandler = async (_req, res) => {
  res.json(await getServerInfo());
};

export const getOverview: RequestHandler = async (_req, res) => {
  const [overview, days] = await Promise.all([
    statsService.getOverview(),
    statsService.getDailyVisits(),
  ]);
  res.json({ overview, days });
};

export const listShops: RequestHandler = async (req, res) => {
  res.json(await shopService.listShops(shopQuerySchema.parse(req.query)));
};

export const getShop: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const [shop, days] = await Promise.all([
    shopService.getShopDetails(shopId),
    statsService.getDailyVisits(shopId),
  ]);
  res.json({ shop, days });
};

export const listShopCustomers: RequestHandler = async (req, res) => {
  const { shopId } = shopIdSchema.parse(req.params);
  const result = await searchCustomers(shopId, shopCustomerQuerySchema.parse(req.query));
  res.json({ ...result, pageSize: CUSTOMERS_PER_PAGE });
};

export const listCustomers: RequestHandler = async (req, res) => {
  res.json(await customerService.listCustomers(customerQuerySchema.parse(req.query)));
};

export const getCustomer: RequestHandler = async (req, res) => {
  const { customerId } = customerIdSchema.parse(req.params);
  res.json(await customerService.getCustomerDetails(customerId));
};

export const getActivity: RequestHandler = async (req, res) => {
  res.json(await listActivity(activityQuerySchema.parse(req.query)));
};
