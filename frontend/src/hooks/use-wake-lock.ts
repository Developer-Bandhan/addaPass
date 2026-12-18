"use client";

import { useEffect, useState } from "react";

/** Keeps the screen on. Returns false when the browser does not allow it. */
export function useWakeLock(): boolean {
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    let stopped = false;
    let lock: WakeLockSentinel | undefined;

    async function keepOn() {
      // The browser drops the lock whenever the page is hidden.
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        // navigator.wakeLock is missing on old browsers and without HTTPS.
        const newLock = await navigator.wakeLock.request("screen");
        if (stopped) return void newLock.release();
        lock = newLock;
        setAllowed(true);
      } catch {
        if (!stopped) setAllowed(false);
      }
    }

    keepOn();
    document.addEventListener("visibilitychange", keepOn);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", keepOn);
      lock?.release().catch(() => {});
    };
  }, []);

  return allowed;
}
