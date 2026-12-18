import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { ShopPlan } from "@/lib/billing-api";
import { formatFullDate } from "@/lib/time";

/** Days before the end when the owner is reminded at the top of the dashboard. */
const REMIND_DAYS = 7;

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

export const needsPayment = ({ status, daysLeft }: ShopPlan) =>
  status === "due" || status === "stopped" || daysLeft <= REMIND_DAYS;

/** The plan in a few words. */
export function planText({ status, endsAt, daysLeft }: ShopPlan): { title: string; text: string } {
  switch (status) {
    case "trial":
      return { title: "Free trial", text: `${days(daysLeft)} left, until ${formatFullDate(endsAt)}` };
    case "active":
      return {
        title: daysLeft <= REMIND_DAYS ? `Your plan ends in ${days(daysLeft)}` : "Plan is active",
        text: `Paid until ${formatFullDate(endsAt)}`,
      };
    case "due":
      return { title: "Your plan has ended", text: `Pay within ${days(daysLeft)} to keep counting visits` };
    case "stopped":
      return { title: "Visits are not being counted", text: "Your plan has ended. Pay to start again." };
  }
}

/** A reminder that opens the payment page. */
export function PlanNotice({ plan }: { plan: ShopPlan }) {
  const { title, text } = planText(plan);
  const isStopped = plan.status === "stopped";
  return (
    <Link
      href="/owner/plan"
      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
        isStopped
          ? "border-red-200 bg-red-50 hover:bg-red-100/70"
          : "border-amber-200 bg-amber-50 hover:bg-amber-100/70"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-stone-900">{title}</span>
        <span className="mt-0.5 block text-[13px] leading-snug text-stone-700">{text}</span>
      </span>
      <span className="shrink-0 rounded-lg bg-[#2d2521] px-3 py-2 text-[13px] font-semibold text-white">
        Pay now
      </span>
    </Link>
  );
}

/** Always on the dashboard, so the owner can see the plan and pay early. */
export function PlanRow({ plan }: { plan: ShopPlan }) {
  const { title, text } = planText(plan);
  return (
    <Link
      href="/owner/plan"
      className="flex items-center gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-2xs transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
    >
      <Icon name="rupee" className="h-5 w-5 shrink-0 text-stone-500" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-stone-900">Plan and payments</span>
        <span className="mt-0.5 block text-xs text-stone-600">
          {title}. {text}
        </span>
      </span>
      <Icon name="arrow" className="h-4 w-4 shrink-0 text-stone-400" />
    </Link>
  );
}
