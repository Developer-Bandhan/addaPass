"use client";

import Link from "next/link";
import { useState } from "react";
import { SectionTitle, WIDTH } from "@/components/home/section";
import { trialText, usePrices } from "@/components/home/trial";
import { BranchTabs, branchSizes } from "@/components/ui/branch-tabs";
import { Icon } from "@/components/ui/icon";
import { formatBranches, formatCounters, formatMonths, formatRupees } from "@/lib/money";

const INCLUDED = [
  "As many customers as you like",
  "Counter QR and wall poster",
  "Offers and automatic messages",
];

/**
 * The prices that the admin set. The website works without them, so errors only hide this part.
 * The plan the admin marked "Most popular" is the dark card with a badge; with none marked, all cards are white.
 * With plans for more branches, buttons on top choose the number of branches.
 */
export function Pricing() {
  const prices = usePrices();
  const [chosen, setChosen] = useState<number | null>(null);

  if (!prices || prices.plans.length === 0) return null;
  const { trialDays } = prices;
  const sizes = branchSizes(prices.plans);
  const size = chosen ?? sizes[0]!;
  const plans = prices.plans.filter((plan) => plan.branches === size);

  return (
    <section
      id="price"
      className={`${WIDTH} animate-fade scroll-mt-24 py-20 lg:py-32`}
    >
      <SectionTitle
        eyebrow="Simple price"
        title={trialDays > 0 ? `Free for ${trialDays} days` : "One small fee"}
        text={
          <>
            {trialDays > 0 &&
              "Try everything first, no payment needed to start. "}
            Free for your customers, always. Pay by UPI, card or netbanking.
          </>
        }
      />

      {trialDays > 0 && (
        <div className="mx-auto mt-10 flex w-fit max-w-full items-center gap-3 rounded-full bg-white py-2 pr-5 pl-2 text-sm text-stone-700 shadow-[0_10px_30px_-18px_rgba(42,24,14,0.5)] ring-1 ring-stone-200 lg:mt-14">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[#2a1a12]">
            <Icon name="gift" className="h-4.5 w-4.5" />
          </span>
          <span>
            <strong className="font-semibold text-stone-900">
              First {trialText(trialDays)} free
            </strong>{" "}
            for every new shop. Pick a plan after that.
          </span>
        </div>
      )}

      {sizes.length > 1 && (
        <div className="mx-auto mt-8 max-w-md lg:mt-14">
          <BranchTabs sizes={sizes} value={size} onChange={setChosen} />
        </div>
      )}

      <ul
        className={`mx-auto flex max-w-5xl flex-wrap justify-center gap-4 ${sizes.length > 1 ? "mt-5 lg:mt-8" : "mt-8 lg:mt-16"}`}
      >
        {plans.map((plan) => {
          const before = plan.discount > 0 ? plan.price : plan.oldPrice;
          const note = [plan.label, plan.discountTitle]
            .filter(Boolean)
            .join(" · ");
          const isDark = plan.isPopular;
          return (
            <li
              key={plan.planId}
              className={`rise-in-view relative flex w-full max-w-sm flex-col rounded-[28px] p-7 lg:w-[calc((100%-2rem)/3)] ${
                isDark
                  ? "bg-[#2a1a12] text-white shadow-[0_30px_60px_-30px_rgba(42,24,14,0.8)]"
                  : "bg-white text-stone-900 ring-1 ring-stone-200"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3
                  className={`text-sm font-semibold ${isDark ? "text-amber-200" : "text-stone-600"}`}
                >
                  {formatMonths(plan.months)}
                </h3>
                {plan.isPopular && (
                  <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-[#2a1a12]">
                    Most popular
                  </span>
                )}
              </div>
              <p className="mt-3 flex items-baseline gap-2 tabular-nums">
                <span className="headline text-6xl normal-case">
                  {formatRupees(plan.amount)}
                </span>
                {before && (
                  <s
                    className={`text-base ${isDark ? "text-stone-400" : "text-stone-500"}`}
                  >
                    {formatRupees(before)}
                  </s>
                )}
              </p>
              {note && (
                <p
                  className={`mt-2 text-sm font-medium break-words ${isDark ? "text-amber-300" : "text-green-700"}`}
                >
                  {note}
                </p>
              )}
              <ul
                className={`mt-5 flex-1 space-y-2 border-t pt-5 text-sm ${isDark ? "border-white/10" : "border-stone-100"}`}
              >
                {[
                  `${formatBranches(plan.branches)}, ${formatCounters(plan.counters)}`,
                  ...INCLUDED,
                ].map((item) => (
                  <li key={item} className="flex gap-2">
                    <Icon
                      name="check"
                      className={`mt-0.5 h-4 w-4 shrink-0 ${isDark ? "text-amber-300" : "text-brand"}`}
                    />
                    <span
                      className={isDark ? "text-stone-200" : "text-stone-700"}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
              <Link
                href="/owner/login"
                className={`mt-6 inline-flex min-h-12 items-center justify-center rounded-full text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  isDark
                    ? "bg-brand text-white hover:bg-[#d9531a]"
                    : "bg-stone-900/5 text-stone-900 hover:bg-stone-900/10"
                }`}
              >
                {trialDays > 0
                  ? `Start free for ${trialText(trialDays)}`
                  : "Start your shop now"}
              </Link>
            </li>
          );
        })}
      </ul>
      {sizes.length > 1 && (
        <p className="mt-6 text-center text-sm text-stone-600">
          One card for all your branches. More than {sizes.at(-1)} branches?{" "}
          <Link
            href="/contact"
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            Contact us
          </Link>
        </p>
      )}
      <p className={`text-center text-sm text-stone-600 ${sizes.length > 1 ? "mt-2" : "mt-6"}`}>
        Already using AddaPass?{" "}
        <Link
          href="/owner/plan"
          className="font-semibold text-brand underline-offset-4 hover:underline"
        >
          Pay for my shop
        </Link>
      </p>
    </section>
  );
}
