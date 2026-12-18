import { useId, type ComponentProps, type ReactNode } from "react";

export const inputClass =
  "min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 " +
  "placeholder:text-stone-400 transition-all focus:border-brand focus:ring-3 focus:ring-brand/15 " +
  "focus:outline-none aria-invalid:border-red-600 aria-invalid:focus:ring-red-600/15";

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  /** Red border only, when the message is shown in a toast. */
  hasError?: boolean;
  /** Receives the id and accessibility attributes for the input. */
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby": string | undefined;
  }) => ReactNode;
}

/** A label, an input, and a hint or error below it. */
export function Field({ label, hint, error, hasError = false, children }: FieldProps) {
  const id = useId();
  const note = error || hint;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-stone-800">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": hasError || Boolean(error),
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={`mt-1.5 text-sm ${error ? "text-red-700" : "text-stone-500"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<ComponentProps<"input">, "onChange"> {
  label: string;
  hint?: string;
  error?: string;
  hasError?: boolean;
  value: string;
  onChange: (value: string) => void;
}

export function TextField({ label, hint, error, hasError, onChange, ...rest }: TextFieldProps) {
  return (
    <Field label={label} hint={hint} error={error} hasError={hasError}>
      {(a11y) => (
        <input
          className={inputClass}
          {...rest}
          {...a11y}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}
