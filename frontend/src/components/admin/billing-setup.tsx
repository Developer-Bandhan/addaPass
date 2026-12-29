"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import {
  saveBilling,
  type AdminDiscount,
  type AdminPlan,
  type BillingSettings,
  type BillingSetup as Setup,
} from "@/lib/admin-api";
import { formatBranches, formatCounters, formatPlan, formatRupees } from "@/lib/money";
import { formatFullDate } from "@/lib/time";
import { DiscountForm, OfferPlans } from "./discount-form";
import { toNumber, toText } from "./form-parts";
import { Loading, PageTitle, Panel } from "./parts";
import { PlanForm } from "./plan-form";
import { SetupList } from "./setup-list";

function discountDetail(
  {
    code,
    kind,
    value,
    endsOn,
    maxUses,
    uses,
    isFirstOnly,
    planIds,
  }: AdminDiscount,
  plans: AdminPlan[],
) {
  // "only 1 month": the plans it works for, by their months. A deleted plan is not named.
  const forPlans =
    planIds &&
    `only ${
      plans
        .filter((plan) => planIds.includes(plan.id))
        .map((plan) => formatPlan(plan))
        .join(" / ") || "deleted plans"
    }`;
  return [
    kind === "percent" ? `${value}% off` : `${formatRupees(value)} off`,
    forPlans || "all plans",
    code ? `code ${code}` : "for everyone",
    isFirstOnly && "first payment only",
    endsOn && `until ${formatFullDate(endsOn)}`,
    maxUses
      ? `used ${uses} of ${maxUses}`
      : `used ${uses} ${uses === 1 ? "time" : "times"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Prices, discounts and rules. Owners and the website see changes at once. */
export function BillingSetup() {
  const { data, error, retry } = useAdminData<Setup>("/billing/setup");

  return (
    <div className="space-y-3">
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-40", "h-40", "h-40"]} />}
      {data && !error && (
        <div className="stagger space-y-4 lg:space-y-5">
          <PageTitle title="Prices and offers" backHref="/admin/payments" />
          <SetupList
            title="Plans"
            path="/plans"
            items={data.plans}
            emptyText="No plan yet. Owners cannot pay online without one."
            Form={PlanForm}
            name={(plan) =>
              `${formatPlan(plan)} for ${formatRupees(plan.price)}`
            }
            detail={(plan) =>
              [
                `${formatBranches(plan.branches)}, ${formatCounters(plan.counters)}`,
                plan.isPopular && "Most popular",
                plan.oldPrice && `Before ${formatRupees(plan.oldPrice)}`,
                plan.label,
                `${formatRupees(Math.round(plan.price / plan.months))} a month`,
              ]
                .filter(Boolean)
                .join(" · ")
            }
            deleteText="Nobody can buy it any more. Shops that already paid keep their months."
            onChanged={retry}
          />
          <OfferPlans.Provider value={data.plans}>
            <SetupList
              title="Offers"
              path="/discounts"
              items={data.discounts}
              emptyText="No offers. Add one to give owners a lower price."
              Form={DiscountForm}
              name={(discount) => discount.title}
              detail={(discount) => discountDetail(discount, data.plans)}
              deleteText="It stops at once. Payments that used it do not change."
              onChanged={retry}
            />
          </OfferPlans.Provider>
          <Rules settings={data.settings} />
          <p className="text-[13px] text-stone-500">
            {data.onlinePayment === null &&
              "Online payment is off. Enter payments yourself on the page of a shop."}
            {data.onlinePayment === "test" &&
              "Online payment is in test mode: owners can pay, but no real money is taken."}
            {data.onlinePayment === "razorpay" &&
              (data.isTestKeys
                ? "Owners pay with Razorpay, with test keys: no real money is taken."
                : "Owners pay with Razorpay. Payments are added by themselves.")}
          </p>
        </div>
      )}
    </div>
  );
}

function Rules({ settings }: { settings: BillingSettings }) {
  const [trialDays, setTrialDays] = useState(toText(settings.trialDays));
  const [trialBranches, setTrialBranches] = useState(
    toText(settings.trialBranches),
  );
  const [trialCounters, setTrialCounters] = useState(
    toText(settings.trialCounters),
  );
  const [graceDays, setGraceDays] = useState(toText(settings.graceDays));
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone ?? "");
  const { busy, save } = useSave();

  function submit(event: FormEvent) {
    event.preventDefault();
    void save(
      () =>
        saveBilling("PUT", "/settings", {
          trialDays: toNumber(trialDays),
          trialBranches: toNumber(trialBranches),
          trialCounters: toNumber(trialCounters),
          graceDays: toNumber(graceDays),
          supportPhone: supportPhone.trim() || null,
        }),
      "Rules saved.",
    );
  }

  return (
    <Panel title="Rules">
      <form
        onSubmit={submit}
        noValidate
        className="space-y-4 px-4 pt-2 pb-5 sm:px-5"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <TextField
            label="Free days"
            hint="For new shops. Old shops keep their date."
            inputMode="numeric"
            value={trialDays}
            onChange={setTrialDays}
          />
          <TextField
            label="Branches in the free days"
            hint="For new shops."
            inputMode="numeric"
            value={trialBranches}
            onChange={setTrialBranches}
          />
          <TextField
            label="Counter phones in the free days"
            hint="For new shops, in all branches together."
            inputMode="numeric"
            value={trialCounters}
            onChange={setTrialCounters}
          />
          <TextField
            label="Extra days to pay"
            hint="After the last day, before things stop. For all shops."
            inputMode="numeric"
            value={graceDays}
            onChange={setGraceDays}
          />
          <TextField
            label="Your number for help"
            hint="Owners can call it about payments. Can be empty."
            type="tel"
            inputMode="numeric"
            value={supportPhone}
            onChange={setSupportPhone}
          />
        </div>
        <Button type="submit" variant="dark" busy={busy}>
          Save rules
        </Button>
      </form>
    </Panel>
  );
}
