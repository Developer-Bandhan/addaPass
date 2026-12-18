"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Reveal } from "@/components/ui/motion";
import { showError, showSuccess } from "@/lib/notify";
import { adjustCount, type Shop, type ShopCustomer } from "@/lib/owner-api";
import { cardStatus } from "@/lib/rewards";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";

/** Opens WhatsApp with this text in the message box. The owner can change it before sending. */
function whatsAppUrl(customer: ShopCustomer, shop: Shop): string {
  const { isReady, left, reward } = cardStatus(shop, customer.count, customer.takenUpTo);
  const status = isReady
    ? `Your free item is ready: ${reward.text}. Come and collect it!`
    : `You have ${customer.count} of ${shop.visitsRequired} visits. ` +
      `${left} more ${left === 1 ? "visit" : "visits"} to get: ${reward.text}.`;
  const text = `Hello ${customer.name}, this is ${shop.name}. ${status}`;
  return `https://wa.me/91${customer.phone}?text=${encodeURIComponent(text)}`;
}

const ACTION =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold " +
  "whitespace-nowrap transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 " +
  "focus-visible:outline-brand";

interface Props {
  customer: ShopCustomer;
  onCount: (customerId: string, count: number) => void;
}

export function CustomerRow({ customer, onCount }: Props) {
  const { shop } = useOwner();
  const [isOpen, setIsOpen] = useState(false);
  const isFull = cardStatus(shop, customer.count, customer.takenUpTo).isReady;
  const progress = Math.min(100, Math.round((customer.count / shop.visitsRequired) * 100));

  return (
    <li className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-orange-200/80 bg-orange-50 text-sm font-bold text-brand uppercase"
            aria-hidden="true"
          >
            {Array.from(customer.name)[0]}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-stone-900">{customer.name}</p>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-stone-500">
              +91 {customer.phone}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${
            isFull
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-stone-200 bg-stone-50 text-stone-700"
          }`}
        >
          {isFull ? `Ready · ${customer.count}/${shop.visitsRequired}` : `${customer.count} / ${shop.visitsRequired} visits`}
        </span>
      </div>

      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
        <div
          className={`h-full rounded-full transition-all duration-500 ${isFull ? "bg-emerald-600" : "bg-brand"}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-stone-500">
        <span className="tabular-nums">
          Total visits: <strong className="font-semibold text-stone-800">{customer.totalVisits}</strong>
          {" · "}
          Free items: <strong className="font-semibold text-stone-800">{customer.totalRedeemed}</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Icon name="clock" className="h-3.5 w-3.5 text-stone-400" />
          {customer.lastVisitAt ? formatDateTime(customer.lastVisitAt) : "No visits yet"}
        </span>
      </div>

      <div className="mt-3.5 grid grid-cols-2 gap-2.5">
        <a
          href={whatsAppUrl(customer, shop)}
          target="_blank"
          rel="noreferrer"
          aria-label={`WhatsApp ${customer.name}`}
          className={`${ACTION} border-stone-200 bg-white text-stone-800 hover:border-emerald-300 hover:bg-emerald-50/60`}
        >
          <Icon name="whatsapp" className="h-4 w-4 text-emerald-600" />
          WhatsApp
        </a>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`Edit count of ${customer.name}`}
          onClick={() => setIsOpen(!isOpen)}
          className={`${ACTION} ${
            isOpen
              ? "border-[#f3c2a4] bg-orange-50 text-brand"
              : "border-stone-200 bg-white text-stone-800 hover:bg-stone-50"
          }`}
        >
          {!isOpen && <Icon name="edit" className="h-4 w-4 text-stone-500" />}
          {isOpen ? "Close" : "Edit count"}
        </button>
      </div>

      <Reveal isOpen={isOpen}>
        <ChangeCount customer={customer} onCount={onCount} />
      </Reveal>
    </li>
  );
}

function ChangeCount({ customer, onCount }: Props) {
  const { shop } = useOwner();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [isMissing, setIsMissing] = useState(false);

  async function change(delta: 1 | -1) {
    setIsMissing(!reason.trim());
    if (!reason.trim()) return showError("Enter a reason.");
    setBusy(true);
    try {
      const count = await adjustCount(shop.id, customer.id, delta, reason);
      onCount(customer.id, count);
      showSuccess(`Saved. The count is now ${count}/${shop.visitsRequired}.`);
      setReason("");
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  return (
    <div className="pt-3.5">
      <div className="space-y-3 border-t border-stone-100 pt-3.5">
        <TextField
          label="Reason"
          placeholder="Example: Customer forgot to scan"
          value={reason}
          onChange={(text) => {
            setReason(text);
            setIsMissing(false);
          }}
          hasError={isMissing}
          maxLength={200}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            busy={busy}
            disabled={customer.count <= 0}
            aria-label="Remove one visit"
            onClick={() => change(-1)}
          >
            −1
          </Button>
          <Button
            variant="secondary"
            busy={busy}
            disabled={customer.count >= shop.visitsRequired}
            aria-label="Add one visit"
            onClick={() => change(1)}
          >
            +1
          </Button>
        </div>
      </div>
    </div>
  );
}
