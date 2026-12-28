"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { SmoothHeight } from "@/components/ui/motion";
import { formatRupees } from "@/lib/money";
import { showError, showSuccess } from "@/lib/notify";
import { updateShop } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

const MAX = 100_000;

/** Only bills from an amount give a visit: the counter then shows a QR for one bill at a time. */
export function MinBillSetting() {
  const { shop, setShop } = useOwner();
  const [isOpen, setIsOpen] = useState(shop.minBill !== null);
  const [amount, setAmount] = useState(String(shop.minBill ?? 500));
  const [busy, setBusy] = useState(false);
  const [hasError, setHasError] = useState(false);

  async function save(minBill: number | null) {
    setBusy(true);
    try {
      setShop(await updateShop(shop.id, { minBill }));
      showSuccess(
        minBill === null
          ? "Off. Every scan of the counter QR counts again."
          : `Saved. Only bills of ${formatRupees(minBill)} or more give a visit.`,
      );
      return true;
    } catch (err) {
      showError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (!isOpen) return setIsOpen(true);
    if (shop.minBill === null || (await save(null))) setIsOpen(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    const isWrong = !Number.isInteger(value) || value < 1 || value > MAX;
    setHasError(isWrong);
    if (isWrong) showError(`Enter an amount from ₹1 to ${formatRupees(MAX)}.`);
    else save(value);
  }

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="min-bill" className="text-sm font-bold tracking-tight text-stone-900">
            Smallest bill for a visit
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">Good for restaurants. A small bill then gives no visit.</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isOpen}
          aria-labelledby="min-bill"
          disabled={busy}
          onClick={toggle}
          className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors after:absolute after:-inset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            isOpen ? "bg-brand" : "bg-stone-300"
          }`}
        >
          <span
            className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none ${
              isOpen ? "translate-x-5" : ""
            }`}
          />
        </button>
      </div>

      <SmoothHeight>
        {isOpen && (
          <form onSubmit={handleSubmit} noValidate className="animate-fade pt-4">
            <div className="flex items-end gap-2.5">
              <div className="flex-1">
                <TextField
                  label="Bill amount in ₹"
                  inputMode="numeric"
                  maxLength={6}
                  value={amount}
                  hasError={hasError}
                  onChange={(value) => {
                    setAmount(value.replace(/\D/g, ""));
                    setHasError(false);
                  }}
                />
              </div>
              <Button type="submit" busy={busy} disabled={amount === String(shop.minBill)} className="min-h-12!">
                {amount === String(shop.minBill) ? "Saved" : "Save"}
              </Button>
            </div>
            <ol className="mt-4 space-y-2">
              {[
                "The counter phone shows a button and no QR. Keep it on the cashier's side.",
                "The cashier looks at the bill and taps the button. AddaPass cannot see the amount.",
                "A QR opens for one customer. A bigger bill is also 1 visit.",
              ].map((step, i) => (
                <li key={step} className="flex gap-2.5 text-[13px] leading-snug text-stone-700">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-semibold text-stone-700">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </form>
        )}
      </SmoothHeight>
    </section>
  );
}
