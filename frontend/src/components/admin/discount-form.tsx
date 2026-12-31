"use client";

import { createContext, useContext, useState, type FormEvent } from "react";
import { DateField } from "@/components/ui/date-picker";
import { TextField } from "@/components/ui/field";
import { useSave } from "@/hooks/use-save";
import {
  saveBilling,
  type AdminDiscount,
  type AdminPlan,
} from "@/lib/admin-api";
import { formatPlan, formatRupees } from "@/lib/money";
import {
  CheckField,
  FormButtons,
  SelectField,
  toNumber,
  toText,
} from "./form-parts";
import type { SetupFormProps } from "./setup-list";

const KINDS = { percent: "Percent", rupees: "Rupees" };

/** The plans the admin can choose for an offer. billing-setup.tsx gives them. */
export const OfferPlans = createContext<AdminPlan[]>([]);

export function DiscountForm({
  item,
  onSaved,
  onCancel,
}: SetupFormProps<AdminDiscount>) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [code, setCode] = useState(item?.code ?? "");
  const [kind, setKind] = useState<AdminDiscount["kind"]>(
    item?.kind ?? "percent",
  );
  const [value, setValue] = useState(toText(item?.value));
  const [endsOn, setEndsOn] = useState(item?.endsOn ?? "");
  const [maxUses, setMaxUses] = useState(toText(item?.maxUses));
  const [isFirstOnly, setFirstOnly] = useState(item?.isFirstOnly ?? false);
  const [isActive, setActive] = useState(item?.isActive ?? true);
  // Which plans it works for (user request, 2026-12-22): a 100% code for 1 month must not give 3 months free.
  const plans = useContext(OfferPlans);
  const [isAllPlans, setAllPlans] = useState(
    item ? item.planIds === null : true,
  );
  const [chosen, setChosen] = useState<string[]>(item?.planIds ?? []);
  const { busy, save } = useSave();

  const toggle = (id: string, on: boolean) =>
    setChosen((ids) =>
      on ? [...ids, id] : ids.filter((other) => other !== id),
    );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const discount = {
      title,
      code: code.trim() || null,
      kind,
      value: toNumber(value),
      endsOn: endsOn || null,
      maxUses: toNumber(maxUses),
      isFirstOnly,
      isActive,
      // A plan deleted since is left out; with none left the server asks to choose one.
      planIds: isAllPlans
        ? null
        : chosen.filter((id) => plans.some((plan) => plan.id === id)),
    };
    const isDone = await save(
      () =>
        item
          ? saveBilling("PUT", `/discounts/${item.id}`, discount)
          : saveBilling("POST", "/discounts", discount),
      code.trim()
        ? "Saved. The code works now."
        : "Saved. Everyone sees the lower price now.",
    );
    if (isDone) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Name"
          hint="Owners see it. Example: Diwali offer"
          maxLength={60}
          value={title}
          onChange={setTitle}
        />
        <TextField
          label="Code"
          hint="Empty: everyone gets it without a code."
          maxLength={20}
          autoComplete="off"
          value={code}
          onChange={(text) => setCode(text.toUpperCase())}
        />
        <div className="grid grid-cols-2 gap-3">
          <SelectField
            label="Discount in"
            options={KINDS}
            value={kind}
            onChange={setKind}
          />
          <TextField
            label="How much"
            inputMode="numeric"
            value={value}
            onChange={setValue}
          />
        </div>
        <div className="grid gap-3 min-[400px]:grid-cols-2">
          <DateField
            label="Last day"
            hint="Can be empty"
            canClear
            value={endsOn}
            onChange={setEndsOn}
          />
          <TextField
            label="Most uses"
            hint="Can be empty"
            inputMode="numeric"
            value={maxUses}
            onChange={setMaxUses}
          />
        </div>
      </div>
      <fieldset className="rounded-xl border border-stone-200 p-3">
        <legend className="px-1 text-sm font-medium text-stone-800">
          Works for
        </legend>
        <CheckField checked={isAllPlans} onChange={setAllPlans}>
          All plans
        </CheckField>
        {!isAllPlans && (
          <div className="mt-1 border-t border-stone-100 pt-1">
            {plans.length === 0 && (
              <p className="py-2 text-sm text-stone-500">Add a plan first.</p>
            )}
            {plans.map((plan) => (
              <CheckField
                key={plan.id}
                checked={chosen.includes(plan.id)}
                onChange={(on) => toggle(plan.id, on)}
              >
                {formatPlan(plan)} for {formatRupees(plan.price)}
                {!plan.isActive && " (off)"}
              </CheckField>
            ))}
            <p className="mt-1 text-xs text-stone-500">
              The offer and its code work only on the plans ticked here.
            </p>
          </div>
        )}
      </fieldset>
      <div className="sm:flex sm:gap-6">
        <CheckField checked={isFirstOnly} onChange={setFirstOnly}>
          Only for a shop&apos;s first payment
        </CheckField>
        <CheckField checked={isActive} onChange={setActive}>
          This offer is on
        </CheckField>
      </div>
      <FormButtons label="Save offer" busy={busy} onCancel={onCancel} />
    </form>
  );
}
