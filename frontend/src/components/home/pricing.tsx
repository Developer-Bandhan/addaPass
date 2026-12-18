"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { getPrices, type PlanPrice } from "@/lib/billing-api";
import { formatMonths, formatRupees } from "@/lib/money";

/** The prices that the admin set. The website works without them, so errors only hide this part. */
export function Pricing({ className }: { className: string }) {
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
    <section id="price" className={`${className} animate-fade pb-16 lg:pb-28`}>
      <h2 className="text-[22px] leading-tight font-bold tracking-tight text-stone-900 lg:text-3xl">
        {trialDays > 0 ? `Free for ${trialDays} days` : "Simple price"}
      </h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-stone-600 lg:text-base">
        {trialDays > 0 && "Try everything first. "}All features are in every plan, with as many customers as you like.
      </p>
      <ul className="mt-5 max-w-xl divide-y divide-stone-200 border-y border-stone-200 lg:mt-8">
        {plans.map((plan) => {
          const before = plan.discount > 0 ? plan.price : plan.oldPrice;
          const note = [plan.label, plan.discountTitle].filter(Boolean).join(" · ");
          return (
            <li key={plan.planId} className="flex items-center justify-between gap-4 py-4">
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-stone-900">{formatMonths(plan.months)}</h3>
                {note && <p className="text-sm break-words text-green-700">{note}</p>}
              </div>
              <p className="flex shrink-0 items-baseline gap-2 tabular-nums">
                {before && <s className="text-sm text-stone-500">{formatRupees(before)}</s>}
                <span className="text-2xl font-bold tracking-tight text-stone-900">
                  {formatRupees(plan.amount)}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 flex flex-wrap gap-2.5">
        <Link href="/owner/login" className={buttonClass()}>
          {trialDays > 0 ? "Start free" : "Start with my shop"}
        </Link>
        <Link href="/owner/plan" className={buttonClass("secondary")}>
          Pay for my shop
        </Link>
      </div>
    </section>
  );
}
