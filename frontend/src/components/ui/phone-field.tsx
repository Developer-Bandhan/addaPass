import { cleanPhone, isPhone } from "@/lib/phone";
import { Field, inputClass } from "./field";

interface Props {
  label: string;
  hint?: string;
  error?: string;
  hasError?: boolean;
  value: string;
  onChange: (phone: string) => void;
  autoFocus?: boolean;
}

export function PhoneField({
  label,
  hint,
  error,
  hasError,
  value,
  onChange,
  autoFocus,
}: Props) {
  const valid = isPhone(value);

  return (
    <Field label={label} hint={hint} error={error} hasError={hasError}>
      {(a11y) => (
        <div className="relative flex items-center">
          <span className="pointer-events-none absolute inset-y-2 left-0 flex items-center border-r border-stone-200 px-3.5 text-sm font-semibold tabular-nums text-stone-600">
            +91
          </span>
          <input
            {...a11y}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => onChange(cleanPhone(e.target.value))}
            className={`${inputClass} pl-16 pr-11 font-medium tabular-nums tracking-wider`}
          />
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="Clear mobile number"
              className="absolute right-2 flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              {valid ? (
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-emerald-600" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              )}
            </button>
          )}
        </div>
      )}
    </Field>
  );
}
