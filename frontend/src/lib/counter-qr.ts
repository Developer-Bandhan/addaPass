export type ScannedQr =
  | { type: "counter"; shopId: string; token: string }
  | { type: "poster" }
  | { type: "unknown" };

/** Reads the text of a scanned QR. The server still checks the token. */
export function readCounterQr(text: string): ScannedQr {
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return { type: "unknown" };
  }
  const [, page, shopId] = url.pathname.split("/");
  const token = url.searchParams.get("t");
  if (page === "v" && shopId && token) return { type: "counter", shopId, token };
  if (page === "s" && shopId) return { type: "poster" };
  return { type: "unknown" };
}
