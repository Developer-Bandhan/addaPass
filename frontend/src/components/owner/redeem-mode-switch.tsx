"use client";

import { useState } from "react";
import { SmoothHeight } from "@/components/ui/motion";
import { showError, showSuccess } from "@/lib/notify";
import { updateShop, type RedeemMode } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

const MODES: { value: RedeemMode; label: string; steps: string[] }[] = [
  {
    value: "scan",
    label: "Scan QR",
    steps: [
      "The customer's ticket shows a QR.",
      "Scan it with your own phone's camera. You must be logged in here on that phone.",
      "Give the item and tap “Item given” on your phone.",
    ],
  },
  {
    value: "tap",
    label: "Tap on their phone",
    steps: [
      "The customer's ticket shows a moving clock. On a screenshot it stands still.",
      "When the item is ready, tap “Item given” on the customer's phone yourself.",
      "Then hand over the item. You do not need a second phone.",
    ],
  },
];

/** One tap changes how free items are confirmed, and saves it at once. */
export function RedeemModeSwitch() {
  const { shop, setShop } = useOwner();
  const [busy, setBusy] = useState(false);
  const isTap = shop.redeemMode === "tap";
  const current = isTap ? MODES[1] : MODES[0];

  async function change(redeemMode: RedeemMode) {
    if (busy || redeemMode === shop.redeemMode) return;
    const before = shop;
    setBusy(true);
    setShop({ ...shop, redeemMode }); // moves at once, and goes back if saving fails
    try {
      setShop(await updateShop(shop.id, { redeemMode }));
      showSuccess("Changed. It also works for tickets that customers already have.");
    } catch (err) {
      setShop(before);
      showError(err);
    }
    setBusy(false);
  }

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <h2 id="redeem-mode" className="text-sm font-bold tracking-tight text-stone-900">
        Giving free items
      </h2>
      <p className="mt-0.5 text-xs text-stone-600">Try both and keep the one that is easier for you.</p>

      <div
        role="radiogroup"
        aria-labelledby="redeem-mode"
        className="relative mt-3.5 grid grid-cols-2 rounded-xl bg-stone-100 p-1"
      >
        <span
          aria-hidden="true"
          className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-[#2d2521] shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none ${
            isTap ? "translate-x-full" : ""
          }`}
        />
        {MODES.map(({ value, label }) => {
          const isSelected = value === current.value;
          return (
            <label
              key={value}
              className={`relative flex min-h-10 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-[13px] font-semibold transition-colors duration-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
                isSelected ? "text-white" : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <input
                type="radio"
                name="redeemMode"
                checked={isSelected}
                onChange={() => change(value)}
                className="sr-only"
              />
              {label}
            </label>
          );
        })}
      </div>

      <div className="mt-4">
        <SmoothHeight>
          <ol key={current.value} className="animate-fade space-y-2">
            {current.steps.map((step, i) => (
              <li key={step} className="flex gap-2.5 text-[13px] leading-snug text-stone-700">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-semibold text-stone-700">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </SmoothHeight>
      </div>
    </section>
  );
}
