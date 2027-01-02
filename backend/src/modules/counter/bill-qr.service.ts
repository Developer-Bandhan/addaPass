import { Op, type Transaction } from 'sequelize';
import { AppError } from '../../utils/app-error';
import { createToken, hashToken } from '../../utils/tokens';
import { visitModeAt } from '../branches/branch.service';
import { activeMinBill, type Shop } from '../shops/shop.model';
import { BillQr } from './bill-qr.model';
import { readQrToken } from './qr-token.service';

/*
 * Shops with a smallest bill (shop.minBill) have no QR that is always there. The cashier looks at
 * the bill and opens a QR for it: one phone, one visit.
 */

/** How long the counter shows the QR. */
export const BILL_QR_SHOW_MS = 60_000;
/** The server takes it a little longer: the customer's page may open slowly. */
const EXTRA_MS = 30_000;
/** After the scan, the same customer can still take a free item with it. */
const REDEEM_MS = 10 * 60_000;
const DELETE_AFTER_MS = 60 * 60_000;

export const qrError = (shop: Shop) =>
  new AppError(
    400,
    'QR_EXPIRED',
    shop.minBill === null
      ? 'This QR is expired. Please scan the QR on the counter.'
      : 'This QR was already used or is too old. Please ask for a new one at the counter.',
  );

export async function openBillQr(
  shop: Shop,
  branchId: string | null,
): Promise<{ id: string; token: string }> {
  if (activeMinBill(shop, await visitModeAt(shop, branchId)) === null) {
    throw new AppError(409, 'NO_SMALLEST_BILL', 'This shop does not use a smallest bill.');
  }
  const now = Date.now();
  await BillQr.destroy({ where: { expiresAt: { [Op.lt]: new Date(now - DELETE_AFTER_MS) } } });
  const token = createToken();
  const qr = await BillQr.create({
    shopId: shop.id,
    branchId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now + BILL_QR_SHOW_MS + EXTRA_MS),
  });
  return { id: qr.id, token };
}

/** For the counter screen, which closes the QR as soon as someone scanned it. */
export const isBillQrScanned = async (shopId: string, id: string): Promise<boolean> =>
  (await BillQr.count({ where: { id, shopId, claimedBy: { [Op.not]: null } } })) > 0;

/** The cashier closed the QR. One that was already scanned stays with that customer. */
export const closeBillQr = (shopId: string, id: string): Promise<number> =>
  BillQr.destroy({ where: { id, shopId, claimedBy: null } });

export interface QrScan {
  token: string;
  /** Tells phones apart, also before the customer has an account. */
  phoneKey: string;
}

/**
 * Checks a scanned QR. For a bill QR it also gives the QR to this phone; the same phone can scan
 * again (a reload, a lost answer), any other phone is refused. Returns null for a QR that does not work.
 */
export async function acceptQr(
  shop: Shop,
  { token, phoneKey }: QrScan,
): Promise<{ branchId: string | null; billQr: BillQr | null } | null> {
  const counterQr = shop.minBill === null && readQrToken(shop, token);
  if (counterQr) return { ...counterQr, billQr: null };

  const claimedBy = hashToken(phoneKey);
  const [, rows] = await BillQr.update(
    { claimedBy },
    {
      where: {
        shopId: shop.id,
        tokenHash: hashToken(token),
        expiresAt: { [Op.gt]: new Date() },
        [Op.or]: [{ claimedBy: null }, { claimedBy }],
      },
      returning: true,
    },
  );
  const billQr = rows[0];
  return billQr ? { branchId: billQr.branchId, billQr } : null;
}

/** Takes the one visit of a bill QR. False when it was already taken. */
export async function useBillQr(id: string, transaction: Transaction): Promise<boolean> {
  const [changed] = await BillQr.update(
    { usedAt: new Date() },
    { where: { id, usedAt: null }, transaction },
  );
  return changed > 0;
}

/**
 * The branch where this phone scanned the QR just now, so it is at the shop and can take a free
 * item. Null when it did not.
 */
export async function whereScanned(
  shop: Shop,
  { token, phoneKey }: QrScan,
): Promise<{ branchId: string | null } | null> {
  const counterQr = shop.minBill === null && readQrToken(shop, token);
  if (counterQr) return counterQr;
  return BillQr.findOne({
    attributes: ['branchId'],
    where: {
      shopId: shop.id,
      tokenHash: hashToken(token),
      claimedBy: hashToken(phoneKey),
      createdAt: { [Op.gt]: new Date(Date.now() - REDEEM_MS) },
    },
  });
}
