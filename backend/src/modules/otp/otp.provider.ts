/** Sends and checks login codes. A real SMS service only has to implement this. */
export interface OtpProvider {
  /** True when sending costs money (a real SMS): then the daily limits apply. */
  sendsSms: boolean;
  send(phone: string): Promise<void>;
  verify(phone: string, code: string): Promise<boolean>;
}

/** Sends one SMS with the code. Throws an AppError the user can read when it fails. */
export type SmsSender = (phone: string, code: string, minutes: number) => Promise<void>;
