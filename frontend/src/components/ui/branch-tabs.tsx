"use client";

import { SlidingBox } from "@/components/ui/sliding-box";

/** The different numbers of branches in the plans, smallest first. */
export const branchSizes = (plans: { branches: number }[]) =>
  [...new Set(plans.map((plan) => plan.branches))].sort((a, b) => a - b);

interface Props {
  sizes: number[];
  value: number;
  disabled?: boolean;
  onChange: (size: number) => void;
}

/** "1 branch | 3 branches | 5 branches": which plans to show. */
export function BranchTabs({ sizes, value, disabled = false, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label="Number of branches"
      className="w-full rounded-2xl bg-stone-200/70 p-1"
    >
      <div className="relative flex gap-1 rounded-xl">
        <SlidingBox index={sizes.indexOf(value)} count={sizes.length} />
        {sizes.map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={size === value}
            disabled={disabled}
            onClick={() => onChange(size)}
            className={`relative min-h-11 min-w-0 flex-1 cursor-pointer rounded-xl px-2 text-sm font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-brand ${
              size === value ? "text-stone-900" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            {size} {size === 1 ? "branch" : "branches"}
          </button>
        ))}
      </div>
    </div>
  );
}
