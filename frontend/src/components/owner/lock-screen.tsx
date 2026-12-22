"use client";

import { useState } from "react";
import { LogoMark } from "@/components/ui/brand-mark";
import { Icon } from "@/components/ui/icon";
import { unlockApp } from "@/lib/app-lock";
import { errorMessage } from "@/lib/api";
import { logout } from "@/lib/owner-api";

/** Covers the owner app while it is locked. The phone checks the fingerprint or face. */
export function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function unlock() {
    setBusy(true);
    setError("");
    try {
      await unlockApp();
      onUnlocked();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function logOut() {
    try {
      await logout();
    } finally {
      window.location.replace("/owner/login");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center overflow-hidden bg-linear-to-b from-[#2d2521] to-[#120e0c] px-6 pt-[env(safe-area-inset-top)] text-center text-white">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-brand/25 blur-3xl" aria-hidden="true" />

      {/* Title sits in the upper part; the unlock button sits low, where the thumb rests. */}
      <div className="relative flex flex-1 flex-col items-center justify-center">
        <LogoMark className="h-12 w-12" />
        <h1 className="mt-5 text-xl font-bold tracking-tight">AddaPass is locked</h1>
        <p className="mt-1.5 max-w-64 text-sm text-stone-400">
          Use your fingerprint or face to open your shop.
        </p>
      </div>

      <button
        type="button"
        onClick={unlock}
        disabled={busy}
        className="group relative flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/8 ring-1 ring-white/20 transition hover:bg-white/12 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand disabled:cursor-wait"
        aria-label="Unlock"
      >
        <span className="absolute inset-0 rounded-full ring-2 ring-brand/60 transition-opacity group-disabled:animate-pulse" aria-hidden="true" />
        <Icon name="fingerprint" className="h-11 w-11 text-amber-200" />
      </button>
      <p className="relative mt-3 text-sm font-semibold">{busy ? "Checking…" : "Tap to unlock"}</p>

      <p role="alert" className="relative mt-2 min-h-5 text-sm text-red-300">
        {error}
      </p>

      <div className="relative mt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-xs text-stone-500">Can&apos;t unlock?</p>
        <button
          type="button"
          onClick={logOut}
          className="mt-1 inline-flex min-h-10 cursor-pointer items-center rounded-xl px-3 text-sm font-semibold text-stone-200 underline-offset-4 hover:underline"
        >
          Log out and log in with OTP
        </button>
      </div>
    </div>
  );
}
