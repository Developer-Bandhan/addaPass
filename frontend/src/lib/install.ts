"use client";

/**
 * "Add to home screen". Android Chrome and desktop browsers offer it with one tap
 * (beforeinstallprompt). iPhones never do: there the user adds it from the Share menu.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallWay = "prompt" | "ios" | "installed" | "none";

let saved: InstallPromptEvent | null = null;
let isInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

// The browser fires this once, early. Listening when this file loads catches it.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // shown by our own button instead
    saved = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    isInstalled = true;
    notify();
  });
}

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  // New iPads say they are a Mac, but only they have a touch screen.
  (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);

export function getInstallWay(): InstallWay {
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isInstalled || isStandalone) return "installed";
  if (saved) return "prompt";
  return isApple() ? "ios" : "none";
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Shows the browser's install box. True when the user installed it. */
export async function promptInstall(): Promise<boolean> {
  const event = saved;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  saved = null; // a prompt can be used only once
  notify();
  return outcome === "accepted";
}
