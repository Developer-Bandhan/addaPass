/** Sends and checks login codes. A real SMS service only has to implement this. */
export interface OtpProvider {
  send(phone: string): Promise<void>;
  verify(phone: string, code: string): Promise<boolean>;
}
