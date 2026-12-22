"use client";

import { useState, type FormEvent } from "react";
import { TextField } from "@/components/ui/field";
import { useSave } from "@/hooks/use-save";
import { saveBilling, type AdminPlan } from "@/lib/admin-api";
import { CheckField, FormButtons, toNumber, toText } from "./form-parts";
import type { SetupFormProps } from "./setup-list";

export function PlanForm({
  item,
  onSaved,
  onCancel,
}: SetupFormProps<AdminPlan>) {
  const [months, setMonths] = useState(toText(item?.months));
  const [price, setPrice] = useState(toText(item?.price));
  const [oldPrice, setOldPrice] = useState(toText(item?.oldPrice));
  const [label, setLabel] = useState(item?.label ?? "");
  const [isActive, setActive] = useState(item?.isActive ?? true);
  const [isPopular, setPopular] = useState(item?.isPopular ?? false);
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const plan = {
      months: toNumber(months),
      price: toNumber(price),
      oldPrice: toNumber(oldPrice),
      label: label.trim() || null,
      isActive,
      isPopular,
    };
    const isDone = await save(
      () =>
        item
          ? saveBilling("PUT", `/plans/${item.id}`, plan)
          : saveBilling("POST", "/plans", plan),
      "Saved. Owners and the website see it now.",
    );
    if (isDone) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Months"
          inputMode="numeric"
          value={months}
          onChange={setMonths}
        />
        <TextField
          label="Price (₹)"
          inputMode="numeric"
          value={price}
          onChange={setPrice}
        />
        <TextField
          label="Old price (₹)"
          hint="Can be empty. Shown crossed out."
          inputMode="numeric"
          value={oldPrice}
          onChange={setOldPrice}
        />
        <TextField
          label="Short note"
          hint="Can be empty. Example: Best value"
          maxLength={30}
          value={label}
          onChange={setLabel}
        />
      </div>
      <CheckField checked={isActive} onChange={setActive}>
        Owners can buy this plan
      </CheckField>
      <CheckField checked={isPopular} onChange={setPopular}>
        Most popular: shown in the dark card on the website, and picked first
        for owners. Only one plan can have it.
      </CheckField>
      <FormButtons label="Save plan" busy={busy} onCancel={onCancel} />
    </form>
  );
}
