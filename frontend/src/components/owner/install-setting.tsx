"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { getReinstallWay, onInstallChange, promptInstall, type ReinstallWay } from "@/lib/install";
import { showSuccess } from "@/lib/notify";
import { InstallSteps } from "./install-app";

const TEXT: Record<Exclude<ReinstallWay, "inside">, string> = {
  installed:
    "AddaPass Shop is installed on this device. No icon on the home screen? Find it in your list of apps and drag it there.",
  prompt: "Removed the app, or never installed it? Put it on your home screen here.",
  ios: "Removed the app, or never added it? See how to put it on your home screen.",
  menu: "No icon on your home screen? Open your browser's menu and choose Install app or Add to Home screen.",
};

/** Settings: always there in the browser, so an owner who removed the app can get it back. */
export function InstallSetting() {
  const way = useSyncExternalStore<ReinstallWay>(onInstallChange, getReinstallWay, () => "inside");
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  if (way === "inside") return null;

  async function install() {
    if (way === "ios") return setIsHelpOpen(true);
    if (await promptInstall(true)) showSuccess("AddaPass Shop is on your home screen.");
  }

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/owner-192.png" alt="" className="h-10 w-10 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Get the app</h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">{TEXT[way]}</p>
        </div>
      </div>

      {(way === "prompt" || way === "ios") && (
        <Button variant="dark" className="mt-4 w-full" onClick={install}>
          {way === "ios" ? "Show me how" : "Install"}
        </Button>
      )}

      <InstallSteps isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </section>
  );
}
