import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../../utils/app-error';
import type { PaymentProvider } from './payment.provider';

const API = 'https://api.razorpay.com/v1';

export interface RazorpayKeys {
  keyId: string;
  keySecret: string;
}

/** Razorpay's signature: HMAC-SHA256 in hex. */
export const sign = (data: string | Buffer, secret: string): string =>
  createHmac('sha256', secret).update(data).digest('hex');

/** Compares in constant time, so the answer time does not give the signature away. */
export function isSameSignature(expected: string, given: unknown): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** What Razorpay's payment window gives the page after a successful payment. */
const proofSchema = z.object({
  razorpay_order_id: z.string().max(100),
  razorpay_payment_id: z.string().max(100),
  razorpay_signature: z.string().max(200),
});

const paise = (rupees: number) => rupees * 100;

/**
 * Razorpay: the server makes an "order" with the price, the page opens Razorpay's window for
 * that order, and the payment counts only with a signature made with our secret key.
 * `request` is replaced in tests.
 */
export function createRazorpayProvider(
  { keyId, keySecret }: RazorpayKeys,
  request: typeof fetch = fetch,
): PaymentProvider {
  const auth = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

  async function call<T>(path: string, body?: object): Promise<T> {
    let res: Response;
    try {
      res = await request(`${API}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      console.error('Razorpay did not answer:', err instanceof Error ? err.message : err);
      throw gatewayError();
    }
    if (!res.ok) {
      console.error(`Razorpay answered ${res.status} for ${path}: ${await res.text()}`);
      throw gatewayError();
    }
    return (await res.json()) as T;
  }

  return {
    name: 'razorpay',

    async start(payment) {
      const order = await call<{ id: string }>('/orders', {
        amount: paise(payment.amount),
        currency: 'INR',
        receipt: payment.id,
        notes: { shopId: payment.shopId, paymentId: payment.id },
      });
      return {
        providerRef: order.id,
        // Only public values: the key id is meant to be on the page, the secret never is.
        checkout: { keyId, orderId: order.id, amount: paise(payment.amount), currency: 'INR' },
      };
    },

    async isPaid(payment, proof) {
      const orderId = payment.providerRef;
      if (!orderId) return false;
      const parsed = proofSchema.safeParse(proof);
      if (parsed.success) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
        return (
          razorpay_order_id === orderId &&
          isSameSignature(sign(`${orderId}|${razorpay_payment_id}`, keySecret), razorpay_signature)
        );
      }
      // The window was closed without a success. A UPI payment may still have gone through, so ask.
      const order = await call<{ status: string; amount_paid: number }>(
        `/orders/${encodeURIComponent(orderId)}`,
      );
      return order.status === 'paid' && order.amount_paid === paise(payment.amount);
    },
  };
}

const gatewayError = () =>
  new AppError(502, 'PAYMENT_GATEWAY_ERROR', 'The payment service did not answer. Please try again.');
