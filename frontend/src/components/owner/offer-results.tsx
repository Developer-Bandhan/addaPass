"use client";

import { useEffect, useState } from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import { getOfferHistory, type OfferHistory, type OfferResults, type SentOffer } from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";

const STATUS_BADGE: Record<SentOffer["status"], { label: string; badgeClass: string }> = {
  sent: { label: "Sent", badgeClass: "text-emerald-700 before:bg-emerald-500" },
  pending: { label: "Sending…", badgeClass: "text-amber-800 before:bg-amber-500 before:animate-pulse" },
  sending: { label: "Sending…", badgeClass: "text-amber-800 before:bg-amber-500 before:animate-pulse" },
  failed: { label: "Failed", badgeClass: "text-red-700 before:bg-red-500" },
};

/** `sentOffers` goes up after each sent offer, which loads the list again. */
export function OfferResultList({ sentOffers }: { sentOffers: number }) {
  const { shop } = useOwner();
  const [history, setHistory] = useState<OfferHistory | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const load = () =>
      getOfferHistory(shop.id).then(
        (found) => {
          if (!active) return;
          setHistory(found);
          setError("");
          // Offers go out in the background: look again until all are sent.
          const isSending = found.offers.some(
            (o) => o.status === "pending" || o.status === "sending",
          );
          if (isSending) timer = setTimeout(load, 3000);
        },
        (err) => active && setError(errorMessage(err)),
      );
    load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [shop.id, sentOffers, attempt]);

  return (
    <section className="space-y-3 pt-2">
      <div>
        <h2 className="text-base font-bold tracking-tight text-stone-900">Past offers</h2>
        <p className="mt-1 text-xs text-stone-500">
          Visits count when a customer comes within 48 hours of opening the alert.
        </p>
      </div>

      {!history && error && (
        <LoadFailed
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      )}

      {!history && !error && (
        <div className="space-y-3 animate-pulse" aria-label="Loading campaign results">
          <div className="h-36 rounded-2xl border border-stone-200/70 bg-white/80" />
        </div>
      )}

      {history?.offers.length === 0 && (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white/70 px-4 py-5 text-center text-xs text-stone-500">
          No offers sent yet.
        </p>
      )}

      {history && (
        <ul className="stagger space-y-3">
          {history.offers.map((offer) => {
            const badge = STATUS_BADGE[offer.status];
            return (
              <li
                key={offer.id}
                className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold break-words text-stone-900">{offer.title}</p>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold before:h-1.5 before:w-1.5 before:rounded-full before:content-[''] ${badge.badgeClass}`}
                  >
                    {badge.label}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] font-medium text-stone-400">
                  {formatDateTime(offer.createdAt)}
                </p>
                <p className="mt-1.5 line-clamp-2 text-xs break-words text-stone-600">{offer.body}</p>
                <Numbers results={offer} />
              </li>
            );
          })}
          <AutoResult
            title="Reward reminders"
            text="When a reward is 2 visits or 1 visit away, or ready."
            results={history.automatic}
          />
          {history.comeback.sent > 0 && (
            <AutoResult
              title="We miss you"
              text="Sent to customers who stopped coming."
              results={history.comeback}
            />
          )}
        </ul>
      )}
    </section>
  );
}

function AutoResult({ title, text, results }: { title: string; text: string; results: OfferResults }) {
  return (
    <li className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-stone-900">{title}</p>
        <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
          Auto
        </span>
      </div>
      <p className="mt-1 text-xs text-stone-500">{text}</p>
      <Numbers results={results} />
    </li>
  );
}

function Numbers({ results }: { results: OfferResults }) {
  const sent = results.sent || 0;
  const opened = results.opened || 0;
  const percent = (n: number) => (sent > 0 ? `${Math.round((n / sent) * 100)}%` : "");
  const items = [
    { label: "Sent", value: sent, rate: "" },
    { label: "Opened", value: opened, rate: percent(opened) },
    { label: "Visits", value: results.visits || 0, rate: "" },
  ];
  return (
    <dl className="mt-3 grid grid-cols-3 divide-x divide-stone-200/80 rounded-xl bg-stone-50 py-2.5 text-center">
      {items.map(({ label, value, rate }) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-[11px] font-medium text-stone-500">{label}</dt>
          <dd className="text-base font-bold tabular-nums text-stone-900 sm:text-lg">
            {value}
            {rate && <span className="ml-1 text-[10px] font-semibold text-stone-400">{rate}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
