"use client";

import { useState, type FormEvent } from "react";
import { TextField } from "@/components/ui/field";
import { useSave } from "@/hooks/use-save";
import { saveBilling, type AdminDiscount } from "@/lib/admin-api";
import { CheckField, FormButtons, SelectField, toNumber, toText } from "./form-parts";
import type { SetupFormProps } from "./setup-list";

const KINDS = { percent: "Percent", rupees: "Rupees" };

export function DiscountForm({ item, onSaved, onCancel }: SetupFormProps<AdminDiscount>) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [code, setCode] = useState(item?.code ?? "");
  const [kind, setKind] = useState<AdminDiscount["kind"]>(item?.kind ?? "percent");
  const [value, setValue] = useState(toText(item?.value));
  const [endsOn, setEndsOn] = useState(item?.endsOn ?? "");
  const [maxUses, setMaxUses] = useState(toText(item?.maxUses));
  const [isFirstOnly, setFirstOnly] = useState(item?.isFirstOnly ?? false);
  const [isActive, setActive] = useState(item?.isActive ?? true);
  const { busy, save } = useSave();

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
    };
    const isDone = await save(
      () =>
        item
          ? saveBilling("PUT", `/discounts/${item.id}`, discount)
          : saveBilling("POST", "/discounts", discount),
      code.trim() ? "Saved. The code works now." : "Saved. Everyone sees the lower price now.",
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
          <SelectField label="Discount in" options={KINDS} value={kind} onChange={setKind} />
          <TextField label="How much" inputMode="numeric" value={value} onChange={setValue} />
        </div>
        <div className="grid gap-3 min-[400px]:grid-cols-2">
          <TextField label="Last day" type="date" hint="Can be empty" value={endsOn} onChange={setEndsOn} />
          <TextField
            label="Most uses"
            hint="Can be empty"
            inputMode="numeric"
            value={maxUses}
            onChange={setMaxUses}
          />
        </div>
      </div>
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
