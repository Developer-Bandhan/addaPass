import { env } from '../../config/env';
import type { Payment } from './billing.model';
import { testPaymentProvider } from './test-payment.provider';

/**
 * Takes the money. A real gateway (Razorpay, PhonePe, …) only has to implement this, and to call
 * `completePayment` from its webhook for people who close the page after paying.
 */
export interface PaymentProvider {
  /** Tells the page which payment window to open. */
  name: string;
  /** Starts a payment. Returns the number that the gateway gave it. */
  start(payment: Payment): Promise<{ providerRef: string }>;
  /** Asks the gateway if it was paid. `proof` comes from the browser, so it must be checked. */
  isPaid(payment: Payment, proof: unknown): Promise<boolean>;
}

/** null: owners cannot pay online, and the admin enters the payments. */
export const paymentProvider: PaymentProvider | null =
  env.paymentProvider === 'test' ? testPaymentProvider : null;
