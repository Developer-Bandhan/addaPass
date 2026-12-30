"use client";

import { useState } from "react";

/** The different numbers of branches in the plans, smallest first. */
export const branchSizes = (plans: { branches: number }[]) =>
  [...new Set(plans.map((plan) => plan.branches))].sort((a, b) => a - b);

interface Props {
  sizes: number[];
  value: number;
  disabled?: boolean;
  onChange: (size: number) => void;
}

// The side of the white box in front moves first, the side behind follows: the box stretches, then closes up.
const FRONT = "280ms cubic-bezier(0.3, 0.7, 0.2, 1)";
const BEHIND = "340ms cubic-bezier(0.3, 0.7, 0.2, 1) 120ms";

/** "1 branch | 3 branches | 5 branches": which plans to show. */
export function BranchTabs({ sizes, value, disabled = false, onChange }: Props) {
  const index = sizes.indexOf(value);
  const [last, setLast] = useState({ index, toRight: true });
  if (last.index !== index) setLast({ index, toRight: index > last.index });

  // One step is a button and the 0.25rem gap after it.
  const inset = (steps: number) => `calc((100% + 0.25rem) * ${steps / sizes.length})`;

  return (
    <div
      role="group"
      aria-label="Number of branches"
      className="w-full rounded-2xl bg-stone-200/70 p-1"
    >
      <div className="relative flex gap-1">
        {index >= 0 && (
          <span
            aria-hidden="true"
            className="absolute inset-y-0 rounded-xl bg-white shadow-xs motion-reduce:transition-none!"
            style={{
              left: inset(index),
              right: inset(sizes.length - 1 - index),
              transition: last.toRight
                ? `right ${FRONT}, left ${BEHIND}`
                : `left ${FRONT}, right ${BEHIND}`,
            }}
          />
        )}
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
