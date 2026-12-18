"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deviceName } from "@/lib/device-name";
import { showError } from "@/lib/notify";
import { startCounter } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

/** Turns this device into the counter screen with one tap. */
export function OpenCounter() {
  const router = useRouter();
  const { shop } = useOwner();
  const [busy, setBusy] = useState(false);

  async function open() {
    setBusy(true);
    try {
      await startCounter(shop.id, deviceName());
      router.replace("/counter");
    } catch (err) {
      showError(err);
    }
    setBusy(false); // Next.js keeps this page in memory and may show it again
  }

  return (
    <div className="relative mt-4">
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-brand px-4 py-2.5 text-white shadow-xs transition-all hover:bg-brand-dark disabled:opacity-60 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="flex items-center gap-2.5">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
            <rect x="3" y="3" width="5" height="5" rx="1" />
            <rect x="12" y="3" width="5" height="5" rx="1" />
            <rect x="3" y="12" width="5" height="5" rx="1" />
            <path strokeLinecap="round" d="M12 12h2v2h-2zm3 3h2v2h-2zm-3 2h2m3-5v2" />
          </svg>
          <span className="text-sm font-semibold">{busy ? "Please wait…" : "Open Counter QR"}</span>
        </span>
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-white/90" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </div>
  );
}
