"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import type { Redemption } from "@/lib/customer-api";
import { showError } from "@/lib/notify";
import { getShopTicket, giveShopTicket } from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";
import { PageHeader } from "./page-header";

/** What the owner sees after scanning a customer's ticket. */
export function ScannedTicket() {
  const { shop } = useOwner();
  const { ticketId } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<Redemption | null>(null);
  const [isJustGiven, setIsJustGiven] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getShopTicket(shop.id, ticketId).then(
      (found) => {
        if (!active) return;
        setTicket(found);
        setIsJustGiven(false);
        setError("");
      },
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [shop.id, ticketId, attempt]);

  const reload = () => setAttempt((n) => n + 1);

  async function give() {
    setBusy(true);
    try {
      setTicket(await giveShopTicket(shop.id, ticketId));
      setIsJustGiven(true);
    } catch (err) {
      showError(err);
      reload(); // someone else may have used it a moment ago
    }
    setBusy(false);
  }

  if (error) return <LoadFailed message={error} onRetry={reload} />;
  if (!ticket) return <p className="text-stone-600">Please wait…</p>;

  return (
    <div className="stagger mx-auto max-w-sm space-y-4">
      <PageHeader title="Free item ticket" />
      <Status ticket={ticket} isJustGiven={isJustGiven} />

      <article className="rounded-3xl bg-gradient-to-b from-[#2d2521] to-[#1a1512] p-5 text-center text-white shadow-[0_18px_34px_-18px_rgba(28,25,23,0.7)]">
        <p className="text-2xl leading-tight font-bold tracking-tight text-balance break-words">
          {ticket.rewardText} <span className="whitespace-nowrap">FREE</span>
        </p>
        <p className="mt-2 text-[15px] break-words text-stone-300">
          For <strong className="font-semibold text-white">{ticket.customerName}</strong>
        </p>
        <p className="mt-0.5 text-[13px] text-stone-400">Ticket from {formatDateTime(ticket.createdAt)}</p>
      </article>

      {ticket.status === "active" && (
        <Button variant="dark" busy={busy} onClick={give} className="min-h-12! w-full">
          <Icon name="check" className="h-5 w-5" />
          Item given
        </Button>
      )}
    </div>
  );
}

function Status({ ticket, isJustGiven }: { ticket: Redemption; isJustGiven: boolean }) {
  const isGood = ticket.status === "active" || isJustGiven;
  const [title, text] = isJustGiven
    ? ["Done", "The ticket is used. It will not work again."]
    : ticket.status === "active"
      ? ["This ticket is correct", "Give the item, then tap “Item given”."]
      : ticket.status === "given"
        ? ["Already given", `Given on ${ticket.givenAt ? formatDateTime(ticket.givenAt) : "an earlier day"}. Do not give it again.`]
        : ["Not valid any more", "This is an old ticket. Do not give the item."];
  return (
    <div role="status" className="flex items-center gap-3">
      <span
        key={title}
        className={`flex h-10 w-10 shrink-0 animate-pop items-center justify-center rounded-full text-white ${
          isGood ? "bg-green-600" : "bg-red-700"
        }`}
      >
        {isGood ? (
          <Icon name="check" className="h-5.5 w-5.5" />
        ) : (
          <span aria-hidden="true" className="text-xl font-bold">
            !
          </span>
        )}
      </span>
      <div className="min-w-0">
        <h2 className="text-xl leading-tight font-bold tracking-tight text-stone-900">{title}</h2>
        <p className="mt-0.5 text-sm text-stone-600">{text}</p>
      </div>
    </div>
  );
}
