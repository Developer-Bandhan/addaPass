"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { getInstallWay, markInstalled, onInstallChange, promptInstall, type InstallWay } from "@/lib/install";
import { showSuccess } from "@/lib/notify";

const HIDDEN_KEY = "addapass-owner-install-hidden";
const noChange = () => () => {};

/** Asks the owner to put the shop app on the home screen. Gone once it is installed. */
export function InstallApp() {
  const way = useSyncExternalStore<InstallWay>(onInstallChange, getInstallWay, () => "none");
  const wasHidden = useSyncExternalStore(
    noChange,
    () => localStorage.getItem(HIDDEN_KEY) === "1",
    () => true,
  );
  const [isHidden, setIsHidden] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  if (wasHidden || isHidden || way === "installed" || way === "none") return null;

  function hide() {
    localStorage.setItem(HIDDEN_KEY, "1");
    setIsHidden(true);
  }

  async function install() {
    if (way === "ios") return setIsHelpOpen(true);
    if (await promptInstall()) showSuccess("AddaPass Shop is on your home screen.");
  }

  return (
    <section className="animate-rise relative flex items-center gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 pr-10 shadow-2xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" className="h-11 w-11 shrink-0 rounded-xl shadow-2xs" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-stone-900">Get the app</p>
        <p className="text-[11px] leading-snug text-stone-500">
          Open your shop from the home screen in one tap.
        </p>
      </div>
      <Button variant="dark" onClick={install} className="min-h-9! shrink-0 px-3.5! text-xs!">
        {way === "ios" ? "How?" : "Install"}
      </Button>
      <button
        type="button"
        onClick={hide}
        aria-label="Hide"
        className="absolute top-1.5 right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden="true">
          <path strokeLinecap="round" d="m5.5 5.5 9 9m0-9-9 9" />
        </svg>
      </button>

      <InstallSteps isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </section>
  );
}

/** iPhone: how to add the app from the Share menu. */
export function InstallSteps({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Add to your home screen"
      confirmLabel="I added it"
      confirmVariant="dark"
      onConfirm={() => {
        onClose();
        markInstalled(); // an iPhone never tells us, so the owner does
      }}
      onClose={onClose}
    >
      <ol className="mt-1 space-y-2.5">
        <Step number={1}>
          Tap <strong className="font-semibold text-stone-900">Share</strong>{" "}
          <ShareIcon /> at the bottom of Safari (in Chrome: at the top).
        </Step>
        <Step number={2}>
          Choose <strong className="font-semibold text-stone-900">Add to Home Screen</strong>. You
          may need to scroll down.
        </Step>
        <Step number={3}>
          Tap <strong className="font-semibold text-stone-900">Add</strong>. AddaPass Shop is now
          on your home screen.
        </Step>
      </ol>
      <p className="mt-3 text-xs text-stone-500">
        Already have the AddaPass Shop icon? Do not add it again, just tap &quot;I added it&quot;.
      </p>
    </ConfirmDialog>
  );
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold text-stone-600">
        {number}
      </span>
      <span className="min-w-0">{children}</span>
    </li>
  );
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="inline h-4 w-4 align-[-3px] text-sky-600" aria-label="Share icon">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 12.5V3m0 0L7 6m3-3 3 3M6.5 9H5.75A1.75 1.75 0 0 0 4 10.75v4.5c0 .97.78 1.75 1.75 1.75h8.5c.97 0 1.75-.78 1.75-1.75v-4.5A1.75 1.75 0 0 0 14.25 9H13.5" />
    </svg>
  );
}
