import type { Request, RequestHandler } from 'express';
import { customerCookie } from '../modules/customers/customer-cookie';
import { findCustomerByDevice } from '../modules/customers/customer-device.service';
import type { Customer } from '../modules/customers/customer.model';
import { AppError } from '../utils/app-error';

const sessions = new WeakMap<Request, { customer: Customer; deviceId: string }>();

/** Recognises a logged-in customer, but also lets everyone else through. */
export const loadCustomer: RequestHandler = async (req, res, next) => {
  const token = customerCookie.read(req);
  const found = token && (await findCustomerByDevice(token));
  if (found) {
    sessions.set(req, found);
    if (found.isStale) customerCookie.set(res, token);
  }
  next();
};

const onlyCustomers: RequestHandler = (req, _res, next) => {
  currentCustomer(req);
  next();
};

/** Lets the request through only for a logged-in customer. */
export const requireCustomer = [loadCustomer, onlyCustomers];

export const currentCustomerOrNull = (req: Request): Customer | null => sessions.get(req)?.customer ?? null;

function currentSession(req: Request) {
  const session = sessions.get(req);
  if (!session) throw new AppError(401, 'NOT_LOGGED_IN', 'Please log in.');
  return session;
}

export const currentCustomer = (req: Request): Customer => currentSession(req).customer;

/** The phone or browser the customer is using now. */
export const currentDeviceId = (req: Request): string => currentSession(req).deviceId;
