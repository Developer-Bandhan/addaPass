import { Op, type Transaction } from 'sequelize';
import { sequelize } from '../../database';
import { AppError } from '../../utils/app-error';
import { isStopped, requireOpenCard } from '../billing/subscription.service';
import { isQrTokenValid } from '../counter/qr-token.service';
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

/** True when a visit at `at` comes within the shop's gap after the last one. */
export const isTooSoon = (shop: Shop, { lastVisitAt }: Membership, at: Date): boolean =>
  lastVisitAt !== null &&
  lastVisitAt !== undefined &&
  at.getTime() < lastVisitAt.getTime() + shop.visitGapMinutes * 60_000;

/**
 * Adds one visit, unless the last one was too recent. `at` is earlier than now for a visit that
 * the shop accepted later.
 * The membership row stays locked until the transaction ends, so scans at the same moment
 * are handled one after another and only the first one counts.
 */
export async function addVisit(
  shop: Shop,
  customerId: string,
  transaction: Transaction,
  at = new Date(),
): Promise<VisitResult> {
  const membership = await Membership.findOne({
    where: { shopId: shop.id, customerId },
    transaction,
    lock: transaction.LOCK.UPDATE,
    rejectOnEmpty: true,
  });

  // A visit accepted late can be older than the last one. Then it is compared with the visits
  // around its own time.
  const { lastVisitAt } = membership;
  const isLate = !!lastVisitAt && at < lastVisitAt;
  const gap = shop.visitGapMinutes * 60_000;
  const isSameVisit = isLate
    ? (await Visit.count({
        where: {
          shopId: shop.id,
          customerId,
          createdAt: { [Op.gt]: new Date(at.getTime() - gap), [Op.lt]: new Date(at.getTime() + gap) },
        },
        transaction,
      })) > 0
    : isTooSoon(shop, membership, at);
  if (isSameVisit) return { status: 'already_counted', membership };

  // A full card stays full until the free item is taken.
  const isFull = membership.currentCount >= shop.visitsRequired;
  await membership.update(
    {
      currentCount: isFull ? membership.currentCount : membership.currentCount + 1,
      totalVisits: membership.totalVisits + 1,
      lastVisitAt: isLate ? lastVisitAt : at,
    },
    { transaction },
  );
  const notificationId = await findRecentOpen(shop.id, customerId, transaction);
  await Visit.create(
    { shopId: shop.id, customerId, notificationId, createdAt: at },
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
  if (source.type === 'scan') await usePendingVisit(shop.id, source.pendingToken, transaction);

  const ids = { shopId: shop.id, customerId };
  await Membership.bulkCreate([ids], { ignoreDuplicates: true, transaction });

  if (source.type === 'scan') return addVisit(shop, customerId, transaction);
  const membership = await Membership.findOne({ where: ids, transaction, rejectOnEmpty: true });
  return { status: 'joined', membership };
}

/** Handles a scan of the counter QR. */
export async function scan(input: {
  shopId: string;
  qrToken: string;
  customerId: string | null;
  pendingToken: string | null;
}): Promise<ScanResult> {
  const { shopId, qrToken, customerId, pendingToken } = input;
  const shop = await getShop(shopId);

  // A shop counts visits in one way only. Its counter screens change to the other QR by themselves.
  if (shop.visitMode === 'approve') {
    throw new AppError(409, 'USE_PRINTED_QR', 'This QR is old. Please scan the printed QR at the shop.');
  }
  if (!isQrTokenValid(shop, qrToken)) {
    // The phone may have reloaded the page while the customer was filling in the form.
    if (pendingToken && (await hasPendingVisit(shopId, pendingToken))) {
      return { status: 'join_needed', shop, pendingToken };
    }
    throw new AppError(
      400,
      'QR_EXPIRED',
      'This QR is expired. Please scan the QR on the counter.',
    );
  }

  const membership =
    customerId && (await Membership.findOne({ where: { shopId, customerId } }));
  if (!membership) {
    await requireOpenCard(shop);
    return { status: 'join_needed', shop, pendingToken: await createPendingVisit(shopId) };
  }
  if (await isStopped(shop)) return { status: 'paused', membership, shop };
  const result = await sequelize.transaction((transaction) =>
    addVisit(shop, membership.customerId, transaction),
  );
  return { ...result, shop };
}
