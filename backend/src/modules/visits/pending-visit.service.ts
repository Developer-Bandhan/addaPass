import { Op, type Transaction } from 'sequelize';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { PendingVisit } from './pending-visit.model';

export const PENDING_MINUTES = 10;

const usable = (shopId: string, token: string) => ({
  shopId,
  tokenHash: hashToken(token),
  usedAt: null,
  expiresAt: { [Op.gt]: new Date() },
});

/** Remembers a good scan, so the visit still counts after the customer fills in the form. */
export async function createPendingVisit(shopId: string): Promise<string> {
  await PendingVisit.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } });

  const token = createToken();
  await PendingVisit.create({
    shopId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + PENDING_MINUTES * 60_000),
  });
  return token;
}

export async function hasPendingVisit(shopId: string, token: string | null): Promise<boolean> {
  return token !== null && (await PendingVisit.count({ where: usable(shopId, token) })) > 0;
}

/** Uses up the scan. Throws if it is too old, already used, or from another shop. */
export async function usePendingVisit(
  shopId: string,
  token: string | null,
  transaction: Transaction,
): Promise<void> {
  const [changed] = token
    ? await PendingVisit.update(
        { usedAt: new Date() },
        { where: usable(shopId, token), transaction },
      )
    : [0];
  if (changed === 0) {
    throw new AppError(400, 'SCAN_EXPIRED', 'This took too long. Please scan the QR on the counter again.');
  }
}
