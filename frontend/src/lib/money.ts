/** Example: "₹1,188" */
export const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** With paise when there are any, and a minus for a loss. Example: "₹1,188", "−₹8.40" */
export const formatPaise = (amount: number) =>
  `${amount < 0 ? "−" : ""}₹${Math.abs(amount).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/** Example: "1 branch", "3 branches" */
export const formatBranches = (count: number) => `${count} ${count === 1 ? "branch" : "branches"}`;

/** Example: "1 counter phone", "3 counter phones" */
export const formatCounters = (count: number) => `${count} counter ${count === 1 ? "phone" : "phones"}`;

/** Example: "3 months", or "3 months, 5 branches" for a plan with more than one. */
export const formatPlan = ({ months, branches }: { months: number; branches: number }) =>
  branches > 1 ? `${formatMonths(months)}, ${formatBranches(branches)}` : formatMonths(months);

/** Example: "1 month", "3 months", "1 year" */
export function formatMonths(months: number): string {
  const [count, unit] = months % 12 === 0 ? [months / 12, "year"] : [months, "month"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
