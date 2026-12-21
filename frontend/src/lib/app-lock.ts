import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { api, ApiError } from "./api";

/** The owner app lock: fingerprint or Face ID through passkeys. Set per phone. */
export interface LockStatus {
  isOn: boolean;
  isLocked: boolean;
}

/** True when this phone can check a fingerprint or face (or a PC its Windows Hello). */
export async function canUseAppLock(): Promise<boolean> {
  try {
    return (
      typeof window !== "undefined" &&
      !!window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    );
  } catch {
    return false;
  }
}

/** The phone's own message is not useful, e.g. when the owner closes the fingerprint window. */
function phoneError(err: unknown): unknown {
  if (err instanceof ApiError) return err;
  const name = err instanceof Error ? err.name : "";
  if (name === "NotAllowedError" || name === "AbortError") {
    return new ApiError(0, "CANCELLED", "Not done. Please try again.");
  }
  return new ApiError(0, "PHONE_ERROR", "This phone could not do it. Please try again.");
}

const post = () => ({ method: "POST" });

// Whether the lock is on for this login, as last heard from the server.
let isOnHere = false;
const remember = (status: LockStatus) => {
  isOnHere = status.isOn;
  return status;
};

// While paying, the UPI app opens over this one: leaving then must not lock.
let pauses = 0;

/** Stops locking on leave until the returned function is called. */
export function pauseAppLock(): () => void {
  pauses += 1;
  let isDone = false;
  return () => {
    if (!isDone) pauses -= 1;
    isDone = true;
  };
}

/**
 * Called when the owner leaves the app (home button, other app, app switcher). Locks it at once,
 * like a bank app. Returns true when it locked.
 */
export function lockOnLeave(): boolean {
  if (!isOnHere || pauses > 0) return false;
  // keepalive: the request still goes out while the phone puts the app away.
  fetch("/api/owners/lock/lock-now", { method: "POST", keepalive: true }).catch(() => {});
  return true;
}

export const getLockStatus = () => api<LockStatus>("/owners/lock").then(remember);

export async function turnOnAppLock(): Promise<LockStatus> {
  try {
    const optionsJSON = await api<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
      "/owners/lock/setup-options",
      post(),
    );
    const response = await startRegistration({ optionsJSON });
    return remember(await api<LockStatus>("/owners/lock/setup", { method: "POST", body: { response } }));
  } catch (err) {
    throw phoneError(err);
  }
}

export async function unlockApp(): Promise<LockStatus> {
  try {
    const optionsJSON = await api<Parameters<typeof startAuthentication>[0]["optionsJSON"]>(
      "/owners/lock/unlock-options",
      post(),
    );
    const response = await startAuthentication({ optionsJSON });
    return remember(await api<LockStatus>("/owners/lock/unlock", { method: "POST", body: { response } }));
  } catch (err) {
    throw phoneError(err);
  }
}

export const turnOffAppLock = () =>
  api<LockStatus>("/owners/lock", { method: "DELETE" }).then(remember);
