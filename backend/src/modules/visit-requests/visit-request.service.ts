import type { Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { isStopped, requirePlan } from '../billing/subscription.service';
import { Customer } from '../customers/customer.model';
import type { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import type { Membership } from '../visits/membership.model';
import { findMembership, lockCard } from '../visits/membership.service';
import { addVisit, isTooSoon } from '../visits/visit.service';
import { requireAtShop, type Position } from './location';
import { VisitRequest } from './visit-request.model';

const MAX_LISTED = 100;

export type RequestResult = {
  status: 'waiting' | 'already_counted' | 'paused';
  membership: Membership;
  shop: Shop;
};

/** Locks the card first. Everything here does it in this order, so two actions never block each other. */
async function lockMember(shopId: string, customerId: string, transaction: Transaction) {
  const membership = await lockCard(shopId, customerId, transaction);
  if (!membership) throw new AppError(404, 'NOT_A_MEMBER', 'You have no card at this shop.');
  return membership;
}

/** A member scanned the printed QR. The visit counts after the shop accepts it. */
export async function requestVisit(
  shopId: string,
  customerId: string,
  position: Position,
): Promise<RequestResult> {
  const shop = await getShop(shopId);
  if (shop.visitMode !== 'approve') {
    throw new AppError(
      409,
      'USE_COUNTER_QR',
      'To count a visit, scan the QR on the counter screen.',
    );
  }
  requireAtShop(shop, position);
  const stopped = await isStopped(shop);

  return sequelize.transaction(async (transaction): Promise<RequestResult> => {
    const membership = await lockMember(shopId, customerId, transaction);
    if (stopped) return { status: 'paused', membership, shop };

    const ids = { shopId, customerId };
    // A second scan is the same visit.
    const waiting = await VisitRequest.count({ where: { ...ids, status: 'waiting' }, transaction });
    if (waiting === 0) {
      if (isTooSoon(shop, membership, new Date())) {
        return { status: 'already_counted', membership, shop };
      }
      await VisitRequest.create(ids, { transaction });
    }
    return { status: 'waiting', membership, shop };
  });
}

/** The customer's newest request at a shop, with the card as it is now. */
export async function getLatest(shopId: string, customerId: string) {
  const shop = await getShop(shopId);
  const request = await VisitRequest.findOne({
    where: { shopId, customerId },
    order: [['createdAt', 'DESC']],
  });
  // After the request, so that an accepted one always comes with the new count.
  const membership = await findMembership(shopId, customerId);
  if (!membership) throw new AppError(404, 'NOT_A_MEMBER', 'You have no card at this shop.');
  return { shop, membership, status: request?.status ?? null };
}

/** The shops where this customer waits for an answer. */
export async function listWaitingShops(customerId: string): Promise<string[]> {
  const requests = await VisitRequest.findAll({
    where: { customerId, status: 'waiting' },
    attributes: ['shopId'],
  });
  return requests.map((request) => request.shopId);
}

export type WaitingRequest = VisitRequest & { customer: Customer };

/**
 * What the shop has to answer. They wait until it does, so the newest come first: the customer at
 * the counter is on top, not below old ones.
 */
export const listForShop = (shopId: string): Promise<WaitingRequest[]> =>
  VisitRequest.findAll({
    where: { shopId, status: 'waiting' },
    include: [{ model: Customer, as: 'customer', required: true }],
    order: [['createdAt', 'DESC']],
    limit: MAX_LISTED,
  }) as Promise<WaitingRequest[]>;

/** The shop's answer. Of two answers at the same moment only the first one works. */
async function decide(
  shop: Shop,
  requestId: string,
  run: (request: VisitRequest, transaction: Transaction) => Promise<'accepted' | 'rejected'>,
): Promise<'accepted' | 'rejected'> {
  const found = await VisitRequest.findOne({ where: { id: requestId, shopId: shop.id } });
  if (!found) throw new AppError(404, 'REQUEST_NOT_FOUND', 'This visit was not found.');

  return sequelize.transaction(async (transaction) => {
    await lockMember(shop.id, found.customerId, transaction);
    const request = await VisitRequest.findOne({
      where: { id: requestId, status: 'waiting' },
      transaction,
    });
    if (!request) {
      throw new AppError(409, 'ALREADY_ANSWERED', 'This visit was already answered.');
    }
    const status = await run(request, transaction);
    await request.update({ status, decidedAt: new Date() }, { transaction });
    return status;
  });
}

/**
 * Counts the visit, at the time of the scan. Returns 'rejected' when another visit of the
 * customer was counted around that time, for example with the counter QR.
 */
export async function acceptRequest(shop: Shop, requestId: string) {
  await requirePlan(shop);
  return decide(shop, requestId, async (request, transaction) => {
    // The shop has one saved place and one printed QR, so these visits belong to its first branch.
    const visit = await addVisit(shop, request.customerId, null, transaction, request.createdAt);
    return visit.status === 'counted' ? 'accepted' : 'rejected';
  });
}

export const rejectRequest = (shop: Shop, requestId: string) =>
  decide(shop, requestId, async () => 'rejected');
