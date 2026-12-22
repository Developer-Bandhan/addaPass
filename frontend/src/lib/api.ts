/** An error response from the backend. `message` is safe to show to the user. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Sent on window when the owner app is locked (fingerprint / Face ID lock). */
export const APP_LOCKED_EVENT = "addapass:app-locked";

/** Calls the backend. The body is sent as JSON, or as it is when it is a file. */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const { method = "GET", body, timeoutMs = 20_000 } = options;
  const isFile = body instanceof Blob;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers:
        body === undefined
          ? undefined
          : { "Content-Type": isFile ? body.type : "application/json" },
      body: body === undefined || isFile ? body : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ApiError(0, "OFFLINE", "No internet. Please try again.");
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // The owner app lock closed the app: OwnerGate shows the lock screen.
    if (res.status === 423) window.dispatchEvent(new Event(APP_LOCKED_EVENT));
    // The admin turned the shop off while the app was open: a new load shows the "turned off" page.
    if (
      data?.error?.code === "SHOP_TURNED_OFF" &&
      window.location.pathname.startsWith("/owner")
    ) {
      window.location.reload();
    }
    throw new ApiError(
      res.status,
      data?.error?.code ?? "SERVER_ERROR",
      data?.error?.message ?? "Something went wrong. Please try again.",
      data?.error?.fields,
    );
  }
  return data as T;
}

/** The message to show for any caught error. */
export const errorMessage = (err: unknown): string =>
  err instanceof ApiError
    ? err.message
    : "Something went wrong. Please try again.";
