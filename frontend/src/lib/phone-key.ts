const STORE_KEY = "addapass-phone-key";
let current: string | null = null;

/**
 * A random word this browser keeps. In a shop with a smallest bill, a QR belongs to the first phone
 * that scans it; with this the server knows the same phone again. It says nothing about the person.
 */
export function phoneKey(): string {
  if (current) return current;
  try {
    current = localStorage.getItem(STORE_KEY);
  } catch {
    // Storage is blocked: the word lasts as long as the page.
  }
  if (!current) {
    current = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
    try {
      localStorage.setItem(STORE_KEY, current);
    } catch {}
  }
  return current;
}
