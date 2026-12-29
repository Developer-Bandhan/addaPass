"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { showError } from "@/lib/notify";

type BillQrState =
  | { status: "closed" | "opening" | "scanned" }
  | { status: "open"; id: string; path: string; showForMs: number };

const CHECK_MS = 1_500;
const SCANNED_MS = 3_000;

/** The QR that the cashier opens for one bill. It closes after a scan, or by itself after a minute. */
export function useBillQr() {
  const [state, setState] = useState<BillQrState>({ status: "closed" });

  const open = useCallback(async () => {
    setState({ status: "opening" });
    try {
      const qr = await api<{ id: string; path: string; showForMs: number }>("/counter/bill-qr", {
        method: "POST",
        timeoutMs: 8_000,
      });
      setState({ status: "open", ...qr });
    } catch (err) {
      setState({ status: "closed" });
      showError(err);
    }
  }, []);

  const openId = state.status === "open" ? state.id : null;
  const showForMs = state.status === "open" ? state.showForMs : 0;

  const close = useCallback(() => {
    setState({ status: "closed" });
    // If this fails, the QR still ends by its own time.
    if (openId) api(`/counter/bill-qr/${openId}`, { method: "DELETE" }).catch(() => {});
  }, [openId]);

  useEffect(() => {
    if (!openId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const isScanned = await api<{ isScanned: boolean }>(`/counter/bill-qr/${openId}`, { timeoutMs: 5_000 }).then(
        (r) => r.isScanned,
        () => false, // no connection for a moment: ask again
      );
      if (!active) return;
      if (isScanned) setState({ status: "scanned" });
      else timer = setTimeout(check, CHECK_MS);
    };
    timer = setTimeout(check, CHECK_MS);
    const end = setTimeout(() => setState({ status: "closed" }), showForMs);
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(end);
    };
  }, [openId, showForMs]);

  useEffect(() => {
    if (state.status !== "scanned") return;
    const timer = setTimeout(() => setState({ status: "closed" }), SCANNED_MS);
    return () => clearTimeout(timer);
  }, [state.status]);

  return { state, open, close };
}
