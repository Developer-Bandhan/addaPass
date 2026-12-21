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

export const getLockStatus = () => api<LockStatus>("/owners/lock");

export async function turnOnAppLock(): Promise<LockStatus> {
  try {
    const optionsJSON = await api<Parameters<typeof startRegistration>[0]["optionsJSON"]>(
      "/owners/lock/setup-options",
      post(),
    );
    const response = await startRegistration({ optionsJSON });
    return await api<LockStatus>("/owners/lock/setup", { method: "POST", body: { response } });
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
    return await api<LockStatus>("/owners/lock/unlock", { method: "POST", body: { response } });
  } catch (err) {
    throw phoneError(err);
  }
}

export const lockAppNow = () => api<LockStatus>("/owners/lock/lock-now", post());

export const turnOffAppLock = () => api<LockStatus>("/owners/lock", { method: "DELETE" });
