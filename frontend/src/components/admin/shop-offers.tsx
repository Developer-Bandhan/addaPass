"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { saveOfferLimits, type ShopOffers as Data } from "@/lib/admin-api";
import { formatDateTime } from "@/lib/time";
import { CheckField, toNumber, toText } from "./form-parts";
import { Loading, Panel } from "./parts";

/** One shop's offers: what it used, its own limits, extra offers, or stopped. */
export function ShopOffers({ shopId, onChanged }: { shopId: string; onChanged: () => void }) {
  const { data, error, retry } = useAdminData<Data>(`/offers/shops/${shopId}`);
  if (error) return <LoadFailed message={error} onRetry={retry} />;
  if (!data) return <Loading heights={["h-40"]} />;
  return (
    <OffersForm
      // A new form after saving, so the fields show what was saved.
      key={JSON.stringify(data.own)}
      shopId={shopId}
      data={data}
      onSaved={() => {
        retry();
        onChanged();
      }}
    />
  );
}

function OffersForm({ shopId, data, onSaved }: { shopId: string; data: Data; onSaved: () => void }) {
  const { quota, own, defaults } = data;
  const [perMonth, setPerMonth] = useState(toText(own.perMonth));
  const [perDay, setPerDay] = useState(toText(own.perDay));
  const [extra, setExtra] = useState(own.extra);
  const [stopped, setStopped] = useState(own.stopped);
  const [unlimited, setUnlimited] = useState(own.unlimited);
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await save(
      () =>
        saveOfferLimits(`/shops/${shopId}`, {
          perMonth: toNumber(perMonth),
          perDay: toNumber(perDay),
          extra,
          stopped,
          unlimited,
        }),
      "Saved.",
    );
    if (saved) onSaved();
  }

  const status = quota.stopped
    ? "Stopped. The owner cannot send offers."
    : quota.unlimited
      ? `No limit. ${quota.usedMonth} sent in 30 days, ${quota.usedToday} today.`
      : quota.canSend
      ? `Can send now. ${quota.usedMonth} of ${quota.perMonth} used in 30 days, ${quota.usedToday} of ${quota.perDay} today.`
      : `Limit reached. ${quota.nextAt ? `Next one ${formatDateTime(quota.nextAt)}.` : ""}`;

  return (
    <Panel title="Offers">
      <form onSubmit={submit} noValidate className="space-y-4 px-4 pt-1 pb-5 sm:px-5">
        <p className={`text-[13px] ${quota.canSend ? "text-stone-600" : "text-amber-800"}`}>{status}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Offers in 30 days"
            hint={`Empty: the usual ${defaults.perMonth}`}
            placeholder={String(defaults.perMonth)}
            inputMode="numeric"
            value={perMonth}
            onChange={setPerMonth}
          />
          <TextField
            label="Offers a day"
            hint={`Empty: the usual ${defaults.perDay}`}
            placeholder={String(defaults.perDay)}
            inputMode="numeric"
            value={perDay}
            onChange={setPerDay}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-stone-900">Extra offers</p>
            <p className="text-xs text-stone-500">For a special day. Used after the limits.</p>
          </div>
          <div className="flex items-center gap-1">
            <Step label="One less" disabled={extra <= 0} onClick={() => setExtra(extra - 1)} path="M5 10h10" />
            <span className="w-9 text-center text-[15px] font-semibold tabular-nums text-stone-900" aria-live="polite">
              {extra}
            </span>
            <Step label="One more" disabled={extra >= 100} onClick={() => setExtra(extra + 1)} path="M5 10h10M10 5v10" />
          </div>
        </div>

        <div>
          <CheckField checked={unlimited} onChange={setUnlimited}>
            No limit for this shop
          </CheckField>
          <CheckField checked={stopped} onChange={setStopped}>
            Stop this shop&apos;s offers
          </CheckField>
        </div>

        <Button type="submit" variant="dark" busy={busy}>
          Save
        </Button>
      </form>
    </Panel>
  );
}

interface StepProps {
  label: string;
  disabled: boolean;
  onClick: () => void;
  path: string;
}

const Step = ({ label, disabled, onClick, path }: StepProps) => (
  <button
    type="button"
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-800 transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-stone-900 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
  >
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
      <path strokeLinecap="round" d={path} />
    </svg>
  </button>
);
