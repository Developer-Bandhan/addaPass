import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { Field, inputClass } from "@/components/ui/field";

// Small pieces of the admin forms.

/** An empty field is null. The server says what is wrong with it. */
export const toNumber = (text: string): number | null => (text.trim() ? Number(text) : null);
export const toText = (value: number | string | null | undefined) => (value ?? "").toString();

interface SelectFieldProps<T extends string> {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}

export function SelectField<T extends string>({ label, options, value, onChange }: SelectFieldProps<T>) {
  return (
    <Field label={label}>
      {(a11y) => (
        <Dropdown
          fieldProps={a11y}
          options={options}
          value={value}
          onChange={onChange}
          className={`${inputClass} flex cursor-pointer items-center justify-between gap-3 text-left data-open:border-brand data-open:ring-3 data-open:ring-brand/15`}
        />
      )}
    </Field>
  );
}

interface CheckFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}

export const CheckField = ({ checked, onChange, children }: CheckFieldProps) => (
  <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-stone-800">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4.5 w-4.5 shrink-0 accent-stone-900"
    />
    {children}
  </label>
);

interface FormButtonsProps {
  label: string;
  busy: boolean;
  onCancel: () => void;
}

export const FormButtons = ({ label, busy, onCancel }: FormButtonsProps) => (
  <div className="flex flex-wrap gap-2.5">
    <Button type="submit" variant="dark" busy={busy}>
      {label}
    </Button>
    <Button variant="secondary" disabled={busy} onClick={onCancel}>
      Cancel
    </Button>
  </div>
);
