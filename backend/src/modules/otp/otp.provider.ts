/** What the SMS company says after sending, in rupees. null: it did not say. */
export interface SmsReceipt {
  cost: number | null;
  /** Money left in the wallet after this SMS */
  balance: number | null;
}

/** Sends and checks login codes. A real SMS service only has to implement this. */
export interface OtpProvider {
  /** True when sending costs money (a real SMS): then the daily limits apply. */
  sendsSms: boolean;
  /** The receipt is null when no SMS was sent. */
  send(phone: string): Promise<SmsReceipt | null>;
  verify(phone: string, code: string): Promise<boolean>;
}

/** Sends one SMS with the code. Throws an AppError the user can read when it fails. */
export type SmsSender = (phone: string, code: string, minutes: number) => Promise<SmsReceipt>;
