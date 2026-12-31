"use client";

import Link from "next/link";
import { BackButton } from "@/components/ui/back-button";
import { QRCodeSVG } from "qrcode.react";
import { useState, useSyncExternalStore } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { formatRupees } from "@/lib/money";
import { visitsText } from "@/lib/rewards";
import { showError, showSuccess } from "@/lib/notify";
import { useBillQr } from "./use-bill-qr";
import { useCounterQr, type CounterData, type RefreshResult } from "./use-counter-qr";

export function CounterScreen() {
  const { state, refreshNow } = useCounterQr();

  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center overflow-auto bg-background px-4 py-3 sm:px-6 sm:py-6">
      {state.status === "ok" ? (
        <CounterQr data={state.data} onRefresh={refreshNow} />
      ) : state.status === "off" ? (
        <div className="animate-rise my-auto w-full max-w-sm rounded-3xl border border-stone-200/90 bg-white p-7 text-center shadow-[0_14px_34px_-16px_rgba(28,25,23,0.18)]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-600">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6" aria-hidden="true">
              <rect x="3.5" y="3.5" width="5" height="5" rx="1" />
              <rect x="11.5" y="3.5" width="5" height="5" rx="1" />
              <rect x="3.5" y="11.5" width="5" height="5" rx="1" />
              <path strokeLinecap="round" d="M12 12l4 4m0-4-4 4" />
            </svg>
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-stone-900">Counter mode is off</h1>
          <p className="mt-1.5 text-sm text-stone-600">
            The shop owner can log in and start it again.
          </p>
          <Link href="/owner" className={`${buttonClass()} mt-6 w-full`}>
            Owner login
          </Link>
        </div>
      ) : (
        <div
          role="status"
          className="animate-fade my-auto w-full max-w-xs rounded-3xl border border-stone-200/90 bg-white px-6 py-7 text-center shadow-xs"
        >
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-orange-50 text-brand">
            {state.status === "offline" ? (
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-5 w-5" aria-hidden="true">
                <path strokeLinecap="round" d="M3 3l14 14M6.5 8.5a6.5 6.5 0 0 1 7.8-.9M9 12a3 3 0 0 1 3.2.4M10 15.5h.01" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5 animate-spin" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            )}
          </div>
          <p className="mt-3 text-sm font-semibold text-stone-800">
            {state.status === "offline" ? "No connection. Trying again…" : "Loading counter QR…"}
          </p>
        </div>
      )}
    </main>
  );
}

function CounterQr({ data, onRefresh }: { data: CounterData; onRefresh: () => Promise<RefreshResult> }) {
  const { shop, minBill, branchName } = data;
  const bill = useBillQr();
  const path = minBill === null ? data.path : bill.state.status === "open" ? bill.state.path : null;
  const screenStaysOn = useWakeLock();
  const [spinning, setSpinning] = useState(false);

  async function handleRefresh() {
    setSpinning(true);
    const result = await onRefresh();
    setSpinning(false);
    if (result === "new") showSuccess("The QR code is changed.");
    if (result === "failed") showError("Could not change the QR code. Please check your internet.");
  }

  // Everything keeps its own height and the QR takes what is left, so no phone has to scroll.
  // On a phone the top bar stays at the top and the buttons at the bottom.
  return (
    <div className="animate-fade flex h-full w-full max-w-md flex-col justify-between gap-3.5 md:max-w-lg md:justify-center short:gap-2.5 sideways:grid sideways:max-w-3xl sideways:grid-cols-2 sideways:gap-x-5">
      <div className="flex shrink-0 items-center justify-between gap-2 tiny:hidden">
        <Link
          href="/owner"
          aria-label="Back to Dashboard"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-2xs transition-colors hover:bg-stone-50"
        >
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4.5 w-4.5" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M17 10a.75.75 0 0 1-.75.75H5.612l4.158 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.612 9.25H16.25A.75.75 0 0 1 17 10Z"
              clipRule="evenodd"
            />
          </svg>
        </Link>

        <span className="text-sm font-semibold tracking-tight text-stone-900">Counter QR Code</span>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={spinning}
          aria-label="Change QR code"
          className={`${minBill === null ? "" : "invisible"} flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-700 shadow-2xs transition-colors hover:bg-stone-50`}
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className={`h-4.5 w-4.5 ${spinning ? "animate-spin" : ""}`}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 8.5A6 6 0 0 0 5.3 6.25M4.25 4.25v3h3m-3 4.25a6 6 0 0 0 10.45 2.25m1.05 2v-3h-3"
            />
          </svg>
        </button>
      </div>

      <header className="relative shrink-0 overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1d17] via-[#1c1613] to-[#14100e] p-4 text-white shadow-[0_14px_30px_-14px_rgba(28,25,23,0.5)] short:rounded-2xl short:p-3">
        <div
          className="pointer-events-none absolute -top-12 -right-8 h-36 w-36 rounded-full bg-brand/35 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3">
          <ShopLogo
            name={shop.name}
            url={shop.logoUrl}
            className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-white/15"
          />
          <div className="min-w-0 flex-1">
            <h1 className="line-clamp-2 text-lg leading-tight font-bold tracking-tight break-words text-white">{shop.name}</h1>
            <p className="truncate text-xs text-stone-400">{branchName ?? "Loyalty counter"}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stone-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
            {minBill === null ? "Live QR" : "Ready"}
          </span>
        </div>
      </header>

      <section className="flex max-h-96 min-h-0 grow flex-col items-center justify-center rounded-3xl md:max-h-112 sideways:max-h-none border border-stone-200/80 bg-white px-5 pt-4 pb-5 text-center shadow-[0_12px_30px_-16px_rgba(28,25,23,0.14)] short:px-4 short:pt-2.5 short:pb-3 sideways:col-start-1 sideways:row-span-6 sideways:row-start-1 sideways:h-full">
        <p className="shrink-0 text-sm font-semibold text-stone-800">
          {minBill === null || path ? "Scan to register visit" : "For the cashier"}
        </p>

        {/* About 60% of the card width, or smaller when the screen is short. */}
        <div className="@container-size mt-3 flex aspect-[8/5] min-h-0 w-full items-center justify-center short:mt-2 sideways:aspect-auto sideways:flex-1">
          {path ? (
          <div className="relative size-[min(62cqw,100cqh)] p-3 short:p-2">
            <span className="pointer-events-none absolute top-0 left-0 h-6 w-6 rounded-tl-xl border-t-[3px] border-l-[3px] border-brand" aria-hidden="true" />
            <span className="pointer-events-none absolute top-0 right-0 h-6 w-6 rounded-tr-xl border-t-[3px] border-r-[3px] border-brand" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-0 left-0 h-6 w-6 rounded-bl-xl border-b-[3px] border-l-[3px] border-brand" aria-hidden="true" />
            <span className="pointer-events-none absolute right-0 bottom-0 h-6 w-6 rounded-br-xl border-r-[3px] border-b-[3px] border-brand" aria-hidden="true" />

            {/* The margin around the code is needed for scanning, so it is part of the image. */}
            <QRCodeSVG
              key={path} // a new code fades in
              value={window.location.origin + path}
              marginSize={2}
              title="QR code for customers to scan"
              className="animate-fade h-full w-full"
            />
          </div>
          ) : (
            minBill !== null && (
              <BillButton
                minBill={minBill}
                isScanned={bill.state.status === "scanned"}
                isOpening={bill.state.status === "opening"}
                onOpen={bill.open}
              />
            )
          )}
        </div>
        {minBill !== null && path && (
          <div className="mt-2 flex w-full shrink-0 items-center justify-between gap-3">
            <p className="text-left text-xs text-stone-600">For one customer. Closes after 1 minute.</p>
            <Button variant="secondary" onClick={bill.close}>
              Close
            </Button>
          </div>
        )}
      </section>

      <div className="shrink-0 rounded-2xl border border-[#f3c2a4] bg-gradient-to-r from-[#fff3eb] to-[#ffe7d7] px-4 py-3 text-center short:py-2">
        <p className="text-xs font-medium text-stone-700 sm:text-sm">
          {minBill === null ? "Scan when you pay" : `Bills of ${formatRupees(minBill)} or more`} – after{" "}
          <span className="font-semibold tabular-nums text-stone-900">{visitsText(shop)}</span>{" "}
          get
        </p>
        <p className="mt-0.5 line-clamp-2 text-base leading-snug font-bold tracking-tight break-words text-brand sm:text-lg">
          {shop.rewardText} FREE 🎉
        </p>
        <p className="mt-1 text-[11px] text-stone-500 short:hidden">
          Loyalty Counter{minBill !== null ? " • One QR for one bill" : path?.startsWith("/v/") ? " • Refreshes every 30s" : ""}
        </p>
      </div>

      {!screenStaysOn && (
        <p className="shrink-0 rounded-xl bg-stone-200/70 px-3 py-2 short:py-1 text-center text-xs font-medium text-stone-600">
          Owner: set this device so that its screen never turns off.
        </p>
      )}

      <div className="flex w-full shrink-0 gap-3">
        <FullScreenButton />
        {/* The top bar with its back arrow is hidden on very short screens. */}
        <BackButton href="/owner" label="Back to Dashboard" className="hidden h-11! w-11! tiny:flex" />
      </div>

      <p className="shrink-0 text-center text-[11px] font-medium text-stone-400 short:hidden">Powered by AddaPass</p>
    </div>
  );
}

/** In a shop with a smallest bill: the cashier checks the bill and opens a QR for this customer. */
function BillButton({
  minBill,
  isScanned,
  isOpening,
  onOpen,
}: {
  minBill: number;
  isScanned: boolean;
  isOpening: boolean;
  onOpen: () => void;
}) {
  if (isScanned) {
    return (
      <div role="status" className="animate-pop text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-600 text-white">
          <Icon name="check" className="h-9 w-9" />
        </span>
        <p className="mt-3 text-lg font-bold text-stone-900">Scanned</p>
      </div>
    );
  }
  return (
    <div className="w-full max-w-sm">
      <Button
        busy={isOpening}
        onClick={onOpen}
        className="min-h-24 w-full rounded-2xl! text-xl! leading-tight short:min-h-16"
      >
        Bill is {formatRupees(minBill)} or more
      </Button>
      <p className="mt-3 text-[13px] leading-snug text-stone-600">
        Check the bill, then tap. Also tap when a customer wants to take a free item.
      </p>
    </div>
  );
}

const onFullScreenChange = (callback: () => void) => {
  document.addEventListener("fullscreenchange", callback);
  return () => document.removeEventListener("fullscreenchange", callback);
};

/** Shown only when the device supports full screen and is not in it yet. */
function FullScreenButton() {
  const canEnter = useSyncExternalStore(
    onFullScreenChange,
    () => document.fullscreenEnabled && !document.fullscreenElement,
    () => false,
  );
  if (!canEnter) return null;
  return (
    <button
      type="button"
      onClick={() => document.documentElement.requestFullscreen().catch(() => { })}
      className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-200/90 bg-white px-3 text-xs font-semibold text-stone-800 shadow-2xs transition-colors hover:bg-stone-50"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-3.5 w-3.5 text-stone-500" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.5 7V4a.5.5 0 0 1 .5-.5h3M13 3.5h3a.5.5 0 0 1 .5.5v3M16.5 13v3a.5.5 0 0 1-.5.5h-3M7 16.5H4a.5.5 0 0 1-.5-.5v-3" />
      </svg>
      Full screen
    </button>
  );
}
