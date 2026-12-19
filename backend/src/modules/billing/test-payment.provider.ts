import { randomUUID } from 'node:crypto';
import type { PaymentProvider } from './payment.provider';

/** Testing only: no money moves, and the page says by itself whether the payment worked. */
export const testPaymentProvider: PaymentProvider = {
  name: 'test',
  async start() {
    return { providerRef: `test_${randomUUID()}`, checkout: null };
  },
  async isPaid(_payment, proof) {
    return proof === 'success';
  },
};
