"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { showError, showSuccess } from "@/lib/notify";
import { updateShop } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

/** The same limit as on the server. */
const MAX = 100;

/** How many metres from the shop a customer can send a visit with the printed QR. */
export function VisitRadius() {
  const { shop, setShop } = useOwner();
  const [text, setText] = useState(String(shop.visitRadius));
  const [busy, setBusy] = useState(false);
  const [hasError, setHasError] = useState(false);
  const isSaved = text === String(shop.visitRadius);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const visitRadius = Number(text);
    const isWrong = visitRadius < 1 || visitRadius > MAX;
    setHasError(isWrong);
    if (isWrong) return showError(`Enter a number from 1 to ${MAX} metres.`);
    setBusy(true);
    try {
      setShop(await updateShop(shop.id, { visitRadius }));
      setText(String(visitRadius));
      showSuccess(`Saved. Customers must be within ${visitRadius} ${visitRadius === 1 ? "metre" : "metres"}.`);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="visit-radius" className="text-sm font-semibold text-stone-900">
        How close must the customer be?
      </label>
      <div className="mt-2 flex gap-2">
        <div
          className={`flex min-w-0 flex-1 items-center overflow-hidden rounded-xl border bg-white transition-all focus-within:ring-3 ${
            hasError
              ? "border-red-600 focus-within:ring-red-600/15"
              : "border-stone-300 focus-within:border-brand focus-within:ring-brand/15"
          }`}
        >
          <input
            id="visit-radius"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={3}
            value={text}
            aria-invalid={hasError}
            aria-describedby="visit-radius-help"
            onChange={(e) => {
              setText(e.target.value.replace(/\D/g, ""));
              setHasError(false);
            }}
            className="h-12 w-0 min-w-0 flex-1 bg-transparent px-4 text-base font-medium tabular-nums text-stone-900 focus:outline-none"
          />
          <span className="flex h-12 shrink-0 items-center border-l border-stone-200 bg-stone-50/90 px-3.5 text-xs font-semibold text-stone-600">
            metres
          </span>
        </div>
        <Button type="submit" busy={busy} disabled={isSaved} className="min-h-12!">
          {isSaved ? "Saved" : "Save"}
        </Button>
      </div>
      <p id="visit-radius-help" className="mt-2 text-xs leading-snug text-stone-600">
        From 1 to {MAX} metres. Phone location is never exact, so up to 30 metres more is allowed when the signal is
        weak. If customers inside your shop are refused, write a bigger number.
      </p>
    </form>
  );
}
