import { api } from "./api";

export type PushSupport =
  | "yes"
  /** iPhone: works only after "Add to Home Screen". */
  | "needs_install"
  | "no";

export function getPushSupport(): PushSupport {
  if ("serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
    return "yes";
  }
  // New iPads say they are a Mac, but only they have a touch screen.
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
  const isInstalled = window.matchMedia("(display-mode: standalone)").matches;
  return isApple && !isInstalled ? "needs_install" : "no";
}

const getStatus = () => api<{ publicKey: string; isOn: boolean }>("/push");

function toBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const text = atob(base64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

async function subscribe(publicKey: string): Promise<void> {
  await navigator.serviceWorker.register("/sw.js");
  const { pushManager } = await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: toBytes(publicKey) };
  const subscription = await pushManager.subscribe(options).catch(async (err) => {
    // Happens when the browser still has a subscription made with an older server key.
    const old = await pushManager.getSubscription();
    if (!old) throw err;
    await old.unsubscribe();
    return pushManager.subscribe(options);
  });
  const { endpoint, keys } = subscription.toJSON();
  await api("/push", { method: "POST", body: { endpoint, keys } });
}

export type PushState = "on" | "off" | "blocked";

/** The state on this device. Never asks for permission. */
export async function getPushState(): Promise<PushState> {
  if (Notification.permission === "denied") return "blocked";
  const { publicKey, isOn } = await getStatus();
  if (!isOn || Notification.permission !== "granted") return "off";

  const registration = await navigator.serviceWorker.getRegistration("/sw.js");
  if (!(await registration?.pushManager.getSubscription())) {
    // The browser dropped the subscription, but the customer wants notifications: renew it.
    await subscribe(publicKey);
  }
  return "on";
}

/** Call this directly from a tap: browsers refuse to ask for permission at other times. */
export async function turnPushOn(): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  await subscribe((await getStatus()).publicKey);
  return "on";
}

export async function turnPushOff(): Promise<PushState> {
  await api("/push/off", { method: "POST" });
  return "off";
}
