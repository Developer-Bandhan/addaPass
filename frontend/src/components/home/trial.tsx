"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { getPrices, type PlanPrice } from "@/lib/billing-api";

type Prices = { trialDays: number; plans: PlanPrice[] };

// One request for the whole home page: the buttons, the trial line and the price cards share it.
let pricesRequest: Promise<Prices> | null = null;
const loadPrices = () => {
  pricesRequest ??= getPrices().catch((err: unknown) => {
    pricesRequest = null; // a later visit tries again
    throw err;
  });
  return pricesRequest;
};

/** The prices and free days the admin set, or null while loading or when the server cannot be reached. */
export function usePrices(): Prices | null {
  const [prices, setPrices] = useState<Prices | null>(null);
  useEffect(() => {
    let active = true;
    loadPrices().then(
      (loaded) => active && setPrices(loaded),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);
  return prices;
}

/** "7 days" or "1 day". */
export const trialText = (days: number) =>
  days === 1 ? "1 day" : `${days} days`;

/**
 * The words on the start buttons (user request, 2026-12-22): "Start for free" while new shops get free days
 * (also while the days load, as they are on by default), "Start your shop now" when the admin set 0 free days.
 */
export function StartLabel() {
  const prices = usePrices();
  return (
    <>
      {prices && prices.trialDays === 0
        ? "Start your shop now"
        : "Start for free"}
    </>
  );
}

/** A tick with "7 days free for your shop" in the hero's list. Hidden when there are no free days. */
export function TrialTick() {
  const prices = usePrices();
  if (!prices || prices.trialDays === 0) return null;
  return (
    <li className="flex items-center gap-1.5 font-semibold text-stone-800">
      <Icon name="check" className="h-4 w-4 text-green-600" />
      {trialText(prices.trialDays)} free for your shop
    </li>
  );
}
