/**
 * Cleans a mobile number while it is typed, pasted or autofilled.
 * Allows up to 12 digits, so a typed "+91" can be removed once the number is complete.
 */
export function cleanPhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.slice(0, 12);
}

/** 9876543210 -> "98765 43210", easier to read and check. */
export const formatPhone = (digits: string) =>
  digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits;

export const isPhone = (phone: string) => /^[6-9]\d{9}$/.test(phone);
