"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { Reveal } from "@/components/ui/motion";
import { getQuote, type PlanPrice, type Price } from "@/lib/billing-api";
import { formatMonths, formatRupees } from "@/lib/money";
import { showError, showSuccess } from "@/lib/notify";

export interface Choice {
  planId: string;
  code: string | null;
}

interface Props {
  shopId: string;
  plans: PlanPrice[];
  busy: boolean;
  onPay: (choice: Choice) => void;
}

/** Choose how many months, add a discount code, and pay. */
export function PlanChoice({ shopId, plans, busy, onPay }: Props) {
  // The plan the admin marked "Most popular" is picked first.
  const [planId, setPlanId] = useState(
    (plans.find((p) => p.isPopular) ?? plans[0]!).planId,
  );
  const [isCodeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState("");
  /** The price with the code that was accepted, for the chosen plan. */
  const [quote, setQuote] = useState<(Price & { code: string }) | null>(null);
  const [checking, setChecking] = useState(false);

  const plan = plans.find((p) => p.planId === planId) ?? plans[0]!;
  const price: Price = quote ?? plan;

  async function check(nextPlanId: string, text: string) {
    setChecking(true);
    try {
      setQuote({ ...(await getQuote(shopId, nextPlanId, text)), code: text });
      return true;
    } catch (err) {
      setQuote(null);
      showError(err);
      return false;
    } finally {
      setChecking(false);
    }
  }

  function choose(nextPlanId: string) {
    setPlanId(nextPlanId);
    // The code saves another amount on another plan.
    if (quote) void check(nextPlanId, quote.code);
  }

  async function apply(event: FormEvent) {
    event.preventDefault();
    const text = code.trim().toUpperCase();
    if (!text) return showError("Enter your discount code.");
    if (await check(plan.planId, text)) showSuccess("The code works.");
  }

  return (
    <section>
      <h2
        id="plans"
        className="text-[15px] font-bold tracking-tight text-stone-900"
      >
        Choose a plan
      </h2>
      <div
        role="radiogroup"
        aria-labelledby="plans"
        className="mt-2.5 space-y-2.5"
      >
        {plans.map((option) => (
          <PlanOption
            key={option.planId}
            plan={option}
            isSelected={option.planId === plan.planId}
            isDisabled={checking || busy}
            onSelect={() => choose(option.planId)}
          />
        ))}
      </div>

      <div className="mt-3">
        {!isCodeOpen && (
          <button
            type="button"
            onClick={() => setCodeOpen(true)}
            className="min-h-11 cursor-pointer rounded-lg text-sm font-semibold text-stone-700 underline underline-offset-4 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-brand"
          >
            I have a discount code
          </button>
        )}
        <Reveal isOpen={isCodeOpen}>
          <form onSubmit={apply} className="flex gap-2.5 py-1">
            <input
              aria-label="Discount code"
              placeholder="Discount code"
              value={code}
              maxLength={20}
              autoCapitalize="characters"
              autoComplete="off"
              onChange={(e) => {
                setCode(e.target.value);
                setQuote(null);
              }}
              className={`${inputClass} min-w-0 flex-1 uppercase placeholder:normal-case`}
            />
            <Button
              type="submit"
              variant="secondary"
              disabled={checking || busy}
              className="min-h-12 shrink-0"
            >
              Apply
            </Button>
          </form>
        </Reveal>
      </div>

      {price.discount > 0 && (
        <dl className="mt-3 space-y-1 text-sm tabular-nums text-stone-600">
          <div className="flex justify-between gap-4">
            <dt>{formatMonths(price.months)}</dt>
            <dd>{formatRupees(price.price)}</dd>
          </div>
          <div className="flex justify-between gap-4 text-green-700">
            <dt className="min-w-0 break-words">{price.discountTitle}</dt>
            <dd className="shrink-0">−{formatRupees(price.discount)}</dd>
          </div>
        </dl>
      )}
      <Button
        busy={busy}
        disabled={checking}
        onClick={() =>
          onPay({ planId: plan.planId, code: quote?.code ?? null })
        }
        className="mt-3 min-h-12 w-full"
      >
        {price.amount === 0
          ? "Start for free"
          : `Pay ${formatRupees(price.amount)}`}
      </Button>
    </section>
  );
}

interface PlanOptionProps {
  plan: PlanPrice;
  isSelected: boolean;
  isDisabled: boolean;
  onSelect: () => void;
}

function PlanOption({
  plan,
  isSelected,
  isDisabled,
  onSelect,
}: PlanOptionProps) {
  const before = plan.discount > 0 ? plan.price : plan.oldPrice;
  const note = [plan.label, plan.discountTitle].filter(Boolean).join(" · ");
  return (
    <label
      className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border bg-white px-4 py-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
        isSelected
          ? "border-stone-900 ring-1 ring-stone-900"
          : "border-stone-200 hover:border-stone-300"
      }`}
    >
      <input
        type="radio"
        name="plan"
        checked={isSelected}
        disabled={isDisabled}
        onChange={onSelect}
        className="h-4.5 w-4.5 shrink-0 accent-stone-900"
      />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[15px] font-semibold text-stone-900">
            {formatMonths(plan.months)}
          </span>
          {plan.isPopular && (
            <span className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">
              Most popular
            </span>
          )}
        </span>
        {note && (
          <span className="block text-[13px] break-words text-green-700">
            {note}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right tabular-nums">
        <span className="block text-[17px] font-bold text-stone-900">
          {formatRupees(plan.amount)}
        </span>
        {before && (
          <s className="block text-[13px] text-stone-500">
            {formatRupees(before)}
          </s>
        )}
      </span>
    </label>
  );
}
