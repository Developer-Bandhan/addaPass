"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SectionTitle, WIDTH } from "@/components/home/section";
import { Icon } from "@/components/ui/icon";
import { getPrices, type PlanPrice } from "@/lib/billing-api";
import { formatMonths, formatRupees } from "@/lib/money";

const INCLUDED = [
  "As many customers as you like",
  "Counter QR and wall poster",
  "Offers and automatic messages",
  "Customer list and CSV download",
];

/** The prices that the admin set. The website works without them, so errors only hide this part. */
export function Pricing() {
  const [prices, setPrices] = useState<{ trialDays: number; plans: PlanPrice[] } | null>(null);

  useEffect(() => {
    let active = true;
    getPrices().then(
      (loaded) => active && setPrices(loaded),
      () => {},
    );
    return () => {
      active = false;
    };
  }, []);

  if (!prices || prices.plans.length === 0) return null;
  const { trialDays, plans } = prices;

  return (
    <section id="price" className={`${WIDTH} animate-fade scroll-mt-24 py-20 lg:py-32`}>
      <SectionTitle
        eyebrow="Simple price"
        title={trialDays > 0 ? `Free for ${trialDays} days` : "One small fee"}
        text={
          <>
            {trialDays > 0 && "Try everything first, no payment needed to start. "}
            Free for your customers, always. Pay by UPI, card or netbanking.
          </>
        }
      />

      <ul className="mx-auto mt-12 flex max-w-5xl flex-wrap justify-center gap-4 lg:mt-16">
        {plans.map((plan, i) => {
          const before = plan.discount > 0 ? plan.price : plan.oldPrice;
          const note = [plan.label, plan.discountTitle].filter(Boolean).join(" · ");
          const isDark = i === 0;
          return (
            <li
              key={plan.planId}
              className={`rise-in-view flex w-full max-w-sm flex-col rounded-[28px] p-7 ${
                isDark
                  ? "bg-[#2a1a12] text-white shadow-[0_30px_60px_-30px_rgba(42,24,14,0.8)]"
                  : "bg-white text-stone-900 ring-1 ring-stone-200"
              }`}
            >
              <h3 className={`text-sm font-semibold ${isDark ? "text-amber-200" : "text-stone-600"}`}>
                {formatMonths(plan.months)}
              </h3>
              <p className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="headline text-6xl normal-case">{formatRupees(plan.amount)}</span>
                {before && (
                  <s className={`text-base ${isDark ? "text-stone-400" : "text-stone-500"}`}>{formatRupees(before)}</s>
                )}
              </p>
              {note && (
                <p className={`mt-2 text-sm font-medium break-words ${isDark ? "text-amber-300" : "text-green-700"}`}>
                  {note}
                </p>
              )}
              <ul className={`mt-5 flex-1 space-y-2 border-t pt-5 text-sm ${isDark ? "border-white/10" : "border-stone-100"}`}>
                {INCLUDED.map((item) => (
                  <li key={item} className="flex gap-2">
                    <Icon name="check" className={`mt-0.5 h-4 w-4 shrink-0 ${isDark ? "text-amber-300" : "text-brand"}`} />
                    <span className={isDark ? "text-stone-200" : "text-stone-700"}>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/owner/login"
                className={`mt-6 inline-flex min-h-12 items-center justify-center rounded-full text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  isDark ? "bg-brand text-white hover:bg-[#d9531a]" : "bg-stone-900/5 text-stone-900 hover:bg-stone-900/10"
                }`}
              >
                Start your shop now
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-center text-sm text-stone-600">
        Already using AddaPass?{" "}
        <Link href="/owner/plan" className="font-semibold text-brand underline-offset-4 hover:underline">
          Pay for my shop
        </Link>
      </p>
    </section>
  );
}
