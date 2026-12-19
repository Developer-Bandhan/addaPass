import type { RequestHandler } from 'express';
import { env } from '../../config/env';
import { AppError } from '../../utils/app-error';
import { confirmGatewayPayment } from './payment.service';
import { isSameSignature, sign } from './razorpay.provider';

interface RazorpayEvent {
  event?: string;
  payload?: { payment?: { entity?: { order_id?: unknown; amount?: unknown; status?: unknown } } };
}

/** The events that mean "the money came". Razorpay may send both, and send each more than once. */
const PAID_EVENTS = new Set(['order.paid', 'payment.captured']);

/**
 * Handles one webhook call from Razorpay. `rawBody` must be the bytes exactly as they came:
 * the signature is made over them.
 */
export async function handleRazorpayEvent(
  rawBody: Buffer,
  signature: unknown,
  secret: string,
): Promise<string> {
  if (!isSameSignature(sign(rawBody, secret), signature)) {
    throw new AppError(400, 'BAD_SIGNATURE', 'The signature does not match.');
  }
  let event: RazorpayEvent;
  try {
    event = JSON.parse(rawBody.toString('utf8')) as RazorpayEvent;
  } catch {
    throw new AppError(400, 'BAD_BODY', 'Not JSON.');
  }
  if (!event.event || !PAID_EVENTS.has(event.event)) return 'ignored';

  const payment = event.payload?.payment?.entity;
  if (
    payment?.status !== 'captured' ||
    typeof payment.order_id !== 'string' ||
    typeof payment.amount !== 'number'
  ) {
    return 'ignored';
  }
  const result = await confirmGatewayPayment(payment.order_id, payment.amount);
  if (result === 'wrong-amount' || result === 'unknown') {
    console.error(`Razorpay webhook: ${result} for order ${payment.order_id}`);
  }
  return result;
}

/** POST /api/payments/razorpay/webhook. Needs express.raw() in front, not express.json(). */
export const razorpayWebhook: RequestHandler = async (req, res) => {
  const secret = env.razorpay.webhookSecret;
  if (env.paymentProvider !== 'razorpay' || !secret) {
    throw new AppError(404, 'NOT_FOUND', 'Not found.');
  }
  if (!Buffer.isBuffer(req.body)) throw new AppError(400, 'BAD_BODY', 'Expected JSON.');
  const result = await handleRazorpayEvent(req.body, req.get('x-razorpay-signature'), secret);
  // 200 for every signed call, also the ones we ignore: otherwise Razorpay keeps sending them.
  res.json({ result });
};
