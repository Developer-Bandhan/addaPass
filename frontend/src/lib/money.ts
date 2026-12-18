/** Example: "₹1,188" */
export const formatRupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/** Example: "1 month", "3 months", "1 year" */
export function formatMonths(months: number): string {
  const [count, unit] = months % 12 === 0 ? [months / 12, "year"] : [months, "month"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}
