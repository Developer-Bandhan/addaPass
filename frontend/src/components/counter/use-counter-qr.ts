"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";

export interface CounterData {
  /** Path and token to put in the QR. Null: the cashier opens a QR for each bill (use-bill-qr.ts). */
  path: string | null;
  /** Only a bill of this many rupees gives a visit. Null: every scan. */
  minBill: number | null;
  /** A staff phone in a branch with the printed QR: it shows the visits to accept, not a QR. */
  showsRequests: boolean;
  refreshInMs: number;
  /** Null: the shop has no name for this branch. */
  branchName: string | null;
  shop: { name: string; logoUrl: string | null; rewardText: string; visitsRequired: number; rewardDays: number | null };
}

export type CounterState =
  | { status: "loading" | "offline" | "off" }
  | { status: "ok"; data: CounterData };

/** "off": counter mode was stopped, the screen already says so. */
export type RefreshResult = "new" | "failed" | "off";

const RETRY_MS = 3_000;
/** The server accepts a QR for 30 seconds after its refresh time. Stop showing it well before. */
const GRACE_MS = 15_000;

/** Keeps the counter QR fresh, and reconnects by itself after internet problems. */
export function useCounterQr(): { state: CounterState; refreshNow: () => Promise<RefreshResult> } {
  const [state, setState] = useState<CounterState>({ status: "loading" });
  const refreshRef = useRef<() => Promise<RefreshResult>>(async () => "off");

  useEffect(() => {
    let stopped = false;
    let running: Promise<RefreshResult> | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let showUntil = 0;

    /** A second call while one is running waits for the same answer. */
    function refresh(): Promise<RefreshResult> {
      running ??= load().finally(() => {
        running = null;
      });
      return running;
    }

    async function load(): Promise<RefreshResult> {
      if (stopped) return "off";
      clearTimeout(timer);
      const startedAt = Date.now();
      let nextIn = RETRY_MS;
      let result: RefreshResult = "failed";
      try {
        const data = await api<CounterData>("/counter/qr", { timeoutMs: 8_000 });
        if (stopped) return "off";
        showUntil = startedAt + data.refreshInMs + GRACE_MS;
        setState({ status: "ok", data });
        nextIn = data.refreshInMs + 200;
        result = "new";
      } catch (err) {
        if (stopped) return "off";
        if (err instanceof ApiError && err.status === 401) {
          stopped = true;
          setState({ status: "off" });
          return "off";
        }
        // A short problem is not shown: the current QR still works.
        if (Date.now() >= showUntil) setState({ status: "offline" });
      }
      timer = setTimeout(refresh, nextIn);
      return result;
    }

    refreshRef.current = refresh;

    // Timers stop while a device sleeps, so refresh as soon as it is back.
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };

    refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      stopped = true;
      refreshRef.current = async () => "off";
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
  }, []);

  const refreshNow = useCallback(() => refreshRef.current(), []);

  return { state, refreshNow };
}
