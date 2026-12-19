import { env } from '../../config/env';
import type { Payment } from './billing.model';
import { createRazorpayProvider } from './razorpay.provider';
import { testPaymentProvider } from './test-payment.provider';

/**
 * Takes the money. A gateway only has to implement this. Payments that finish after the page
 * was closed come in through the gateway's webhook (see razorpay.webhook.ts).
 */
export interface PaymentProvider {
  /** Tells the page which payment window to open. */
  name: string;
  /**
   * Starts a payment. `providerRef` is the gateway's number for it; `checkout` is what the page
   * needs to open the window. Both are public: never put a secret in them.
   */
  start(payment: Payment): Promise<{ providerRef: string; checkout: object | null }>;
  /** Asks the gateway if it was paid. `proof` comes from the browser, so it must be checked. */
  isPaid(payment: Payment, proof: unknown): Promise<boolean>;
}

function pickProvider(): PaymentProvider | null {
  switch (env.paymentProvider) {
    case 'test':
      return testPaymentProvider;
    case 'razorpay':
      return createRazorpayProvider(env.razorpay);
    default:
      return null;
  }
}

/** null: owners cannot pay online, and the admin enters the payments. */
export const paymentProvider: PaymentProvider | null = pickProvider();
