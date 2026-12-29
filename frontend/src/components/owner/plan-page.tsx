"use client";

import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import {
  completePayment,
  getPlanDetails,
  METHOD_LABELS,
  startPayment,
  type Payment,
  type PlanDetails,
  type ShopPlan,
} from "@/lib/billing-api";
import { formatBranches, formatCounters, formatPlan, formatRupees } from "@/lib/money";
import { showError, showSuccess } from "@/lib/notify";
import { pauseAppLock } from "@/lib/app-lock";
import { payWithRazorpay } from "@/lib/razorpay";
import { formatFullDate } from "@/lib/time";
import Link from "next/link";
import { PageHeader } from "./page-header";
import { useOwner } from "./owner-context";
import { PaymentWindow } from "./payment-window";
import { PlanChoice, type Choice } from "./plan-choice";
import { planText } from "./plan-notice";

export function PlanPage() {
  const { owner, shop, setShop } = useOwner();
  const [details, setDetails] = useState<PlanDetails | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [openPayment, setOpenPayment] = useState<Payment | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getPlanDetails(shop.id).then(
      (loaded) => active && setDetails(loaded),
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [shop.id, attempt]);

  function finish(plan: ShopPlan) {
    setShop({ ...shop, plan });
    setAttempt((n) => n + 1); // loads the payments and the prices again
    showSuccess(`Payment received. Your plan is active until ${formatFullDate(plan.endsAt)}.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function pay({ planId, code }: Choice) {
    setBusy(true);
    try {
      const { payment, window, checkout, plan } = await startPayment(shop.id, planId, code);
      if (!window) finish(plan);
      else if (window === "razorpay" && checkout) {
        let proof = null;
        const resumeLock = pauseAppLock(); // paying opens the UPI app
        try {
          proof = await payWithRazorpay(checkout, {
            description: `${formatPlan(payment)} plan`,
            phone: owner.phone,
          });
        } catch (err) {
          showError(err);
        }
        resumeLock();
        // Also without a proof: the server asks Razorpay, a UPI payment may have gone through.
        await complete(payment, proof, true);
      } else setOpenPayment(payment);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  /** Asks the server whether the payment went through. */
  async function complete(payment: Payment, proof: unknown, isGateway: boolean) {
    try {
      const { payment: checked, plan } = await completePayment(shop.id, payment.id, proof);
      if (checked.status === "paid") finish(plan);
      else if (isGateway) {
        showError("The payment was not finished. If money was taken, your plan updates by itself in a few minutes.");
      } else showError("The payment was not made. Nothing has changed.");
    } catch (err) {
      showError(err);
    }
  }

  /** The test window closed. */
  async function closeWindow(proof: unknown) {
    if (!openPayment) return;
    setBusy(true);
    await complete(openPayment, proof, false);
    setOpenPayment(null);
    setBusy(false);
  }

  return (
    <div className="stagger space-y-5">
      <PageHeader title="Plan and payments" />

      <PlanState plan={shop.plan} limits={details?.limits ?? null} />

      {error && (
        <LoadFailed
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      )}
      {!details && !error && (
        <div aria-label="Loading" className="h-64 animate-pulse rounded-2xl border border-stone-200/70 bg-white/80" />
      )}
      {details && !error && (
        <>
          {details.canPayOnline && details.plans.length > 0 ? (
            // Starts again after a payment: a used code must not stay in the field.
            <PlanChoice
              key={details.payments[0]?.id ?? "first"}
              shopId={shop.id}
              details={details}
              busy={busy}
              onPay={pay}
            />
          ) : null}
          {details.canPayOnline && details.plans.length > 0 ? (
            <p className="-mt-2 text-[13px] leading-relaxed text-stone-500">
              By paying you agree to our{" "}
              <Link href="/terms" className="underline underline-offset-2">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/refund" className="underline underline-offset-2">
                Refund Policy
              </Link>
              .
            </p>
          ) : (
            <p className="text-sm leading-relaxed text-stone-600">
              Online payment is not open yet. Please contact us to pay.
            </p>
          )}
          {details.supportPhone && <Help phone={details.supportPhone} />}
          {details.payments.length > 0 && <Payments payments={details.payments} />}
        </>
      )}

      <PaymentWindow payment={openPayment} busy={busy} onClose={closeWindow} />
    </div>
  );
}

const DOT = { trial: "bg-green-600", active: "bg-green-600", due: "bg-amber-500", stopped: "bg-red-600" };

function PlanState({ plan, limits }: { plan: ShopPlan; limits: PlanDetails["limits"] | null }) {
  const { title, text } = planText(plan);
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4">
      <p className="flex items-center gap-2 text-[15px] font-semibold text-stone-900">
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT[plan.status]}`} />
        {title}
      </p>
      <p className="mt-0.5 text-sm text-stone-600">{text}</p>
      {limits && (
        <p className="text-sm text-stone-600">
          {formatBranches(limits.branches)}, {formatCounters(limits.counters)}
        </p>
      )}
      {plan.status === "stopped" && (
        <dl className="mt-3 space-y-2 border-t border-stone-100 pt-3 text-[13px] leading-snug">
          <div>
            <dt className="font-semibold text-stone-900">Stopped</dt>
            <dd className="text-stone-600">Counting visits, new members, sending offers, changing counts</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-900">Still works</dt>
            <dd className="text-stone-600">
              Your customers&apos; cards, free items they have already earned, your customer list
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}

const Help = ({ phone }: { phone: string }) => (
  <div>
    <p className="text-sm text-stone-600">Need help with a payment?</p>
    <div className="mt-2 grid grid-cols-2 gap-2.5">
      <a href={`tel:+91${phone}`} className={buttonClass("secondary")}>
        <Icon name="phone" className="h-4 w-4 text-stone-500" />
        Call
      </a>
      <a href={`https://wa.me/91${phone}`} target="_blank" rel="noreferrer" className={buttonClass("secondary")}>
        <Icon name="whatsapp" className="h-4 w-4 text-stone-500" />
        WhatsApp
      </a>
    </div>
  </div>
);

const Payments = ({ payments }: { payments: Payment[] }) => (
  <section>
    <h2 className="text-[15px] font-bold tracking-tight text-stone-900">Your payments</h2>
    <ul className="mt-1 divide-y divide-stone-200">
      {payments.map(({ id, months, branches, amount, method, paidAt, endsAfter }) => (
        <li key={id} className="flex justify-between gap-4 py-3 text-sm">
          <div className="min-w-0">
            <p className="font-medium text-stone-900">{formatPlan({ months, branches })}</p>
            <p className="text-[13px] text-stone-500">
              {paidAt && formatFullDate(paidAt)} · {METHOD_LABELS[method]}
            </p>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <p className="font-semibold text-stone-900">{formatRupees(amount)}</p>
            {endsAfter && <p className="text-[13px] text-stone-500">until {formatFullDate(endsAfter)}</p>}
          </div>
        </li>
      ))}
    </ul>
  </section>
);
