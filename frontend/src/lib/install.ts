"use client";

/**
 * "Add to home screen". Android Chrome and desktop browsers offer it with one tap
 * (beforeinstallprompt). iPhones never do: there the user adds it from the Share menu.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface RelatedAppsNavigator extends Navigator {
  getInstalledRelatedApps?: () => Promise<unknown[]>;
}

export type InstallWay = "prompt" | "ios" | "installed" | "none";

let saved: InstallPromptEvent | null = null;
// False until the browser has said whether the app is on this device, so the card never flashes.
let isChecked = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/**
 * Remembered after a reload, a logout and a new login, so the app is not offered twice.
 * "added": installed from here. "confirmed": the browser itself also said it is installed.
 */
const INSTALLED_KEY = "addapass-owner-installed";
const isRemembered = () => localStorage.getItem(INSTALLED_KEY) !== null;

/** Asks the browser if the app is installed (Chrome and Edge; needs related_applications in owner.webmanifest). */
async function checkInstalled(): Promise<void> {
  try {
    const apps = await (navigator as RelatedAppsNavigator).getInstalledRelatedApps?.();
    if (apps?.length) {
      localStorage.setItem(INSTALLED_KEY, "confirmed");
    } else if (apps && localStorage.getItem(INSTALLED_KEY) === "confirmed") {
      // It was there and now it is not: the owner removed it, so offer it again.
      localStorage.removeItem(INSTALLED_KEY);
    }
  } catch {
    // The browser cannot tell: use what we remember.
  }
  isChecked = true;
  notify();
}

/** Call when the app was added, so this browser does not offer it again. */
export function markInstalled(): void {
  if (!isRemembered()) localStorage.setItem(INSTALLED_KEY, "added");
  notify();
}

// The browser fires this once, early. Listening when this file loads catches it.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // shown by our own button instead
    saved = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    markInstalled();
  });
  void checkInstalled();
}

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // New iPads say they are a Mac, but only they have a touch screen.
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** For the dashboard card, which must not offer the app twice. */
export function getInstallWay(): InstallWay {
  if (isStandalone() || isRemembered()) return "installed";
  if (!isChecked) return "none";
  if (saved) return "prompt";
  return isApple() ? "ios" : "none";
}

/** "inside": this is the installed app. "menu": only the browser's own menu can add it. */
export type ReinstallWay = "inside" | "installed" | "prompt" | "ios" | "menu";

/** For Settings, where an owner who removed the app gets it back: "added" may be out of date there. */
export function getReinstallWay(): ReinstallWay {
  if (isStandalone()) return "inside";
  if (localStorage.getItem(INSTALLED_KEY) === "confirmed") return "installed";
  if (saved) return "prompt";
  return isApple() ? "ios" : "menu";
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Shows the browser's install box, unless the app is already there. True when the user installed it.
 * isAgain: the owner says the app is gone, so only the browser's own answer can stop it.
 */
export async function promptInstall(isAgain = false): Promise<boolean> {
  await checkInstalled(); // it may have been installed from another tab or the browser menu
  const event = saved;
  const isThere = isAgain ? localStorage.getItem(INSTALLED_KEY) === "confirmed" : isRemembered();
  if (!event || isThere) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  saved = null; // a prompt can be used only once
  if (outcome === "accepted") markInstalled();
  notify();
  return outcome === "accepted";
}
