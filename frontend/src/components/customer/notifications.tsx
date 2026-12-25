"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { usePush } from "@/hooks/use-push";

const BOX = "space-y-3 rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-2xs";
const PILL =
  "flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-stone-700 " +
  "shadow-2xs transition-colors hover:bg-stone-50 disabled:opacity-60";

function InstallHelp() {
  return (
    <div className={BOX}>
      <p className="font-semibold">🔔 Get offers and free item alerts on your iPhone</p>
      <ol className="list-decimal space-y-1 pl-5 text-zinc-700">
        <li>
          Tap the <strong>Share</strong> button of your browser
        </li>
        <li>
          Choose <strong>Add to Home Screen</strong>
        </li>
        <li>Open AddaPass from your home screen and log in</li>
        <li>
          Turn on <strong>Notifications</strong>
        </li>
      </ol>
      <p className="text-xs text-stone-500">
        Already have the AddaPass icon? Do not add it again, just open it.
      </p>
    </div>
  );
}

function BlockedHelp() {
  return (
    <p className="text-zinc-700">
      Notifications are blocked. To get offers, allow them for this site in your browser settings.
    </p>
  );
}

/** Asked once, right after the first visit at a shop. */
export function NotificationQuestion() {
  const { state, busy, turnOn } = usePush();

  if (state === "needs_install") return <InstallHelp />;
  if (state === "on") {
    // Also covers customers who already had notifications on: a short, harmless confirmation.
    return <p className="font-medium text-green-700">🔔 Notifications are on.</p>;
  }
  if (state !== "off") return null;
  return (
    <div className={BOX}>
      <p className="text-[15px] font-semibold">Get offers and free item alerts?</p>
      <Button variant="dark" busy={busy} onClick={turnOn} className="w-full">
        <Icon name="bell" className="h-5 w-5" />
        Allow
      </Button>
    </div>
  );
}

/**
 * The small on/off switch on top of the cards page. When notifications cannot be turned on from
 * here, a tap shows how to do it.
 */
export function NotificationSwitch() {
  const { state, busy, turnOn, turnOff } = usePush();
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  if (state === "loading" || state === "unsupported") return null;

  if (state === "needs_install" || state === "blocked") {
    return (
      <div className="relative shrink-0">
        <button
          type="button"
          aria-label="Notifications are off. How to turn them on"
          aria-expanded={isHelpOpen}
          onClick={() => setIsHelpOpen(!isHelpOpen)}
          className={PILL}
        >
          <Icon name="bell" className="h-5 w-5" />
          <span className="text-sm font-medium">Off</span>
        </button>
        {isHelpOpen && (
          <div className="animate-rise absolute top-full right-0 z-20 mt-2 w-72 rounded-2xl shadow-xl">
            {state === "needs_install" ? (
              <InstallHelp />
            ) : (
              <div className={BOX}>
                <BlockedHelp />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const isOn = state === "on";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label="Notifications"
      disabled={busy}
      onClick={isOn ? turnOff : turnOn}
      className={`${PILL} shrink-0`}
    >
      <Icon name="bell" className="h-5 w-5" />
      <span
        aria-hidden
        className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${
          isOn ? "bg-green-600" : "bg-stone-400"
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white transition-transform ${isOn ? "translate-x-4" : ""}`}
        />
      </span>
    </button>
  );
}
