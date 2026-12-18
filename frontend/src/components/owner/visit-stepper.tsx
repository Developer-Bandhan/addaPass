import { useId, type ReactNode } from "react";
import { Icon } from "@/components/ui/icon";

export const MIN_VISITS = 2;
export const MAX_VISITS = 30;

interface Props {
  value: number;
  onChange: (value: number) => void;
  error?: string;
}

/** Number of visits for the free item: minus and plus, with the stamps of the card below. */
export function VisitStepper({ value, onChange, error }: Props) {
  const id = useId();
  const step = (by: number) =>
    onChange(Math.min(MAX_VISITS, Math.max(MIN_VISITS, value + by)));

  return (
    <div role="group" aria-labelledby={`${id}-label`}>
      <p
        id={`${id}-label`}
        className="mb-1.5 text-sm font-medium text-stone-800"
      >
        Visits needed for the free item
      </p>
      <div
        className={`flex h-12 items-center justify-between rounded-xl border bg-white p-1 ${
          error ? "border-red-600" : "border-stone-300"
        }`}
      >
        <StepButton
          label="One visit less"
          disabled={value <= MIN_VISITS}
          onClick={() => step(-1)}
        >
          <path strokeLinecap="round" d="M5 10h10" />
        </StepButton>
        <p
          aria-live="polite"
          className="text-base font-semibold tabular-nums text-stone-900"
        >
          {value} visits
        </p>
        <StepButton
          label="One visit more"
          disabled={value >= MAX_VISITS}
          onClick={() => step(1)}
        >
          <path strokeLinecap="round" d="M5 10h10M10 5v10" />
        </StepButton>
      </div>

      <CardPreview total={value} />
      <p
        className={`mt-1.5 text-sm ${error ? "text-red-700" : "text-stone-500"}`}
      >
        {error || `The free item comes on visit ${value}.`}
      </p>
    </div>
  );
}

/** How the customer's card will look: a stamp per visit, a gift where a reward is. */
export function CardPreview({ total, gifts = [] }: { total: number; gifts?: number[] }) {
  return (
    <div aria-hidden="true" className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {Array.from({ length: total }, (_, i) =>
        i === total - 1 || gifts.includes(i + 1) ? (
          <span
            key={i}
            className={`flex h-6 w-6 items-center justify-center rounded-full ${
              i === total - 1
                ? "bg-[#2d2521] text-white"
                : "border border-stone-400 bg-stone-100 text-stone-700"
            }`}
          >
            <Icon name="gift" className="h-3.5 w-3.5" />
          </span>
        ) : (
          <span
            key={i}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-300 bg-white text-[10px] font-semibold tabular-nums text-stone-500"
          >
            {i + 1}
          </span>
        ),
      )}
    </div>
  );
}

interface StepButtonProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}

function StepButton({ label, disabled, onClick, children }: StepButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-11 cursor-pointer items-center justify-center rounded-lg bg-stone-100 text-stone-800 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-brand active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100"
    >
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="h-4.5 w-4.5"
        aria-hidden="true"
      >
        {children}
      </svg>
    </button>
  );
}
