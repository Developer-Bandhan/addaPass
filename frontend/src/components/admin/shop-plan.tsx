"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-picker";
import { TextField } from "@/components/ui/field";
import { Reveal } from "@/components/ui/motion";
import { useSave } from "@/hooks/use-save";
import { PLAN_STATUS_LABELS, saveBilling, type AdminShopDetails } from "@/lib/admin-api";
import { formatBranches, formatCounters } from "@/lib/money";
import { formatFullDate } from "@/lib/time";
import { FormButtons, SelectField, toNumber } from "./form-parts";
import { Panel } from "./parts";

interface Props {
  shop: AdminShopDetails;
  onChanged: () => void;
}

/** The plan of one shop: enter a payment that came in another way, or set the last day by hand. */
export function ShopPlan({ shop, onChanged }: Props) {
  const [open, setOpen] = useState<"payment" | "date" | "counters" | null>(null);
  const close = () => setOpen(null);
  const saved = () => {
    close();
    onChanged();
  };
  const isOver = shop.planStatus === "due" || shop.planStatus === "stopped";

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 py-3.5 sm:px-5">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">{PLAN_STATUS_LABELS[shop.planStatus]}</h2>
          <p className={`text-[13px] ${isOver ? "text-red-700" : "text-stone-500"}`}>
            {isOver ? "Ended on" : "Until"} {formatFullDate(shop.planEndsAt)}
          </p>
          <p className="text-[13px] text-stone-500">
            {formatBranches(shop.maxBranches)}, {formatCounters(shop.maxCounters)}
            {shop.extraCounters > 0 && ` + ${shop.extraCounters} extra`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="dark" onClick={() => setOpen(open === "payment" ? null : "payment")} className="px-3.5! text-[13px]!">
            Add payment
          </Button>
          <Button variant="secondary" onClick={() => setOpen(open === "date" ? null : "date")} className="px-3.5! text-[13px]!">
            Change date
          </Button>
          <Button variant="secondary" onClick={() => setOpen(open === "counters" ? null : "counters")} className="px-3.5! text-[13px]!">
            Extra counters
          </Button>
        </div>
      </div>
      <Reveal isOpen={open === "payment"}>
        <div className="border-t border-stone-100 px-4 pt-4 pb-5 sm:px-5">
          <PaymentForm shop={shop} onSaved={saved} onCancel={close} />
        </div>
      </Reveal>
      <Reveal isOpen={open === "date"}>
        <div className="border-t border-stone-100 px-4 pt-4 pb-5 sm:px-5">
          <DateForm shopId={shop.id} onSaved={saved} onCancel={close} />
        </div>
      </Reveal>
      <Reveal isOpen={open === "counters"}>
        <div className="border-t border-stone-100 px-4 pt-4 pb-5 sm:px-5">
          <CountersForm shop={shop} onSaved={saved} onCancel={close} />
        </div>
      </Reveal>
    </Panel>
  );
}

interface FormProps {
  shopId: string;
  onSaved: () => void;
  onCancel: () => void;
}

const METHODS = { upi: "UPI", cash: "Cash", bank: "Bank transfer" };

type ShopFormProps = Omit<FormProps, "shopId"> & Pick<Props, "shop">;

function PaymentForm({ shop, onSaved, onCancel }: ShopFormProps) {
  // The same size as now. After the free days: the smallest.
  const isTrial = shop.planStatus === "trial";
  const [branches, setBranches] = useState(String(isTrial ? 1 : shop.maxBranches));
  const [counters, setCounters] = useState(String(isTrial ? 1 : shop.maxCounters));
  const [months, setMonths] = useState("1");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<keyof typeof METHODS>("upi");
  const [note, setNote] = useState("");
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const payment = {
      months: toNumber(months),
      branches: toNumber(branches),
      counters: toNumber(counters),
      amount: toNumber(amount),
      method,
      note,
    };
    const isDone = await save(
      () => saveBilling("POST", `/shops/${shop.id}/payments`, payment),
      "Payment added. The plan is longer now.",
    );
    if (isDone) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <TextField label="Months" inputMode="numeric" value={months} onChange={setMonths} />
        <TextField label="Branches" inputMode="numeric" value={branches} onChange={setBranches} />
        <TextField label="Counter phones" inputMode="numeric" value={counters} onChange={setCounters} />
        <TextField label="Money received (₹)" inputMode="numeric" value={amount} onChange={setAmount} />
        <SelectField label="Paid by" options={METHODS} value={method} onChange={setMethod} />
        <TextField label="Note" placeholder="Can be empty" maxLength={200} value={note} onChange={setNote} />
      </div>
      <FormButtons label="Add payment" busy={busy} onCancel={onCancel} />
    </form>
  );
}

/** Counter phones for this shop on top of its plan. They stay when it buys another plan. */
function CountersForm({ shop, onSaved, onCancel }: ShopFormProps) {
  const [extra, setExtra] = useState(String(shop.extraCounters));
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const isDone = await save(
      () => saveBilling("PUT", `/shops/${shop.id}/extra-counters`, { extraCounters: toNumber(extra) }),
      "Extra counter phones saved.",
    );
    if (isDone) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="max-w-xs">
        <TextField
          label="Extra counter phones"
          hint={`On top of the ${shop.maxCounters} in the plan. 0 for none.`}
          inputMode="numeric"
          value={extra}
          onChange={setExtra}
        />
      </div>
      <FormButtons label="Save" busy={busy} onCancel={onCancel} />
    </form>
  );
}

function DateForm({ shopId, onSaved, onCancel }: FormProps) {
  const [endsOn, setEndsOn] = useState("");
  const [reason, setReason] = useState("");
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const isDone = await save(
      () => saveBilling("PUT", `/shops/${shopId}/end`, { endsOn, reason }),
      "The last day was changed.",
    );
    if (isDone) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <DateField
          label="Last day of the plan"
          hint="A day in the past ends it."
          value={endsOn}
          onChange={setEndsOn}
        />
        <TextField
          label="Reason"
          hint="Only you see it, in Activity."
          maxLength={200}
          value={reason}
          onChange={setReason}
        />
      </div>
      <FormButtons label="Change date" busy={busy} onCancel={onCancel} />
    </form>
  );
}
