import type { Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { isStopped, requireOpenCard } from '../billing/subscription.service';
import { acceptQr, qrError, useBillQr, type QrScan } from '../counter/bill-qr.service';
import { queueCardAlert } from '../notifications/automatic.service';
import { findRecentOpen } from '../notifications/open.service';
import type { Shop } from '../shops/shop.model';
import { getShop } from '../shops/shop.service';
import { Membership } from './membership.model';
import { createPendingVisit, hasPendingVisit, usePendingVisit } from './pending-visit.service';
import { Visit } from './visit.model';

export type VisitResult =
  | { status: 'counted'; membership: Membership }
  | { status: 'already_counted'; membership: Membership }
  /** The shop's plan has ended: nothing is counted, but a free item can still be taken. */
  | { status: 'paused'; membership: Membership }
  /** Joined without a visit, from the wall poster. */
  | { status: 'joined'; membership: Membership };

export type ScanResult =
  | { status: 'join_needed'; shop: Shop; pendingToken: string }
  | (VisitResult & { shop: Shop });

/**
 * Adds one visit, unless the last one was too recent.
 * The membership row stays locked until the transaction ends, so scans at the same moment
 * are handled one after another and only the first one counts.
 */
async function addVisit(
  shop: Shop,
  customerId: string,
  branchId: string | null,
  transaction: Transaction,
): Promise<VisitResult> {
  const membership = await Membership.findOne({
    where: { shopId: shop.id, customerId },
    transaction,
    lock: transaction.LOCK.UPDATE,
    rejectOnEmpty: true,
  });

  const now = new Date();
  if (membership.lastVisitAt) {
    const nextVisitAt = new Date(
      membership.lastVisitAt.getTime() + shop.visitGapMinutes * 60_000,
    );
    if (now < nextVisitAt) return { status: 'already_counted', membership };
  }

  // A full card stays full until the free item is taken.
  const isFull = membership.currentCount >= shop.visitsRequired;
  await membership.update(
    {
      currentCount: isFull ? membership.currentCount : membership.currentCount + 1,
      totalVisits: membership.totalVisits + 1,
      lastVisitAt: now,
    },
    { transaction },
  );
  const notificationId = await findRecentOpen(shop.id, customerId, transaction);
  await Visit.create(
    { shopId: shop.id, branchId, customerId, notificationId, createdAt: now },
    { transaction },
  );
  if (!isFull) await queueCardAlert(shop, membership, transaction);
  return { status: 'counted', membership };
}

/** How a customer joins: `scan` also counts the visit that was scanned, `poster` does not. */
export type JoinSource = { type: 'scan'; pendingToken: string | null } | { type: 'poster' };

/** Makes the customer a member of the shop if needed, and counts the scanned visit. */
export async function joinShop(
  shop: Shop,
  customerId: string,
  source: JoinSource,
  transaction: Transaction,
): Promise<VisitResult> {
  await requireOpenCard(shop);
  const branchId =
    source.type === 'scan' ? await usePendingVisit(shop.id, source.pendingToken, transaction) : null;

  const ids = { shopId: shop.id, customerId };
  await Membership.bulkCreate([ids], { ignoreDuplicates: true, transaction });

  if (source.type === 'scan') return addVisit(shop, customerId, branchId, transaction);
  const membership = await Membership.findOne({ where: ids, transaction, rejectOnEmpty: true });
  return { status: 'joined', membership };
}

/** Handles a scan of the counter QR. */
export async function scan(input: {
  shopId: string;
  qr: QrScan;
  customerId: string | null;
  pendingToken: string | null;
}): Promise<ScanResult> {
  const { shopId, qr, customerId, pendingToken } = input;
  const shop = await getShop(shopId);

  const accepted = await acceptQr(shop, qr);
  if (!accepted) {
    // The phone may have reloaded the page while the customer was filling in the form.
    if (pendingToken && (await hasPendingVisit(shopId, pendingToken))) {
      return { status: 'join_needed', shop, pendingToken };
    }
    throw qrError(shop);
  }
  const { billQr, branchId } = accepted;

  const membership =
    customerId && (await Membership.findOne({ where: { shopId, customerId } }));
  if (!membership) {
    await requireOpenCard(shop);
    if (billQr?.usedAt) throw qrError(shop);
    const newToken = await createPendingVisit(shopId, {
      billQrId: billQr?.id ?? null,
      branchId,
    });
    return { status: 'join_needed', shop, pendingToken: newToken };
  }
  if (await isStopped(shop)) return { status: 'paused', membership, shop };
  const result = await sequelize.transaction(async (transaction): Promise<VisitResult> => {
    // The visit of this bill is already on the card: the customer opened the page again.
    if (billQr && !(await useBillQr(billQr.id, transaction))) {
      return { status: 'already_counted', membership };
    }
    return addVisit(shop, membership.customerId, branchId, transaction);
  });
  return { ...result, shop };
}
