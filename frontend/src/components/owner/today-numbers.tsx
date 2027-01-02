"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import { ALL_BRANCHES, getToday, type TodayStats } from "@/lib/owner-api";
import { BranchChip } from "./branch-chip";
import { useOwner } from "./owner-context";

interface MetricCard {
  key: keyof TodayStats;
  label: string;
  cardClass: string;
  iconBg: string;
  dotClass: string;
  icon: ReactNode;
}

const METRICS: MetricCard[] = [
  {
    key: "visits",
    label: "Visits",
    cardClass: "border-[#f3c2a4] bg-gradient-to-br from-[#ffe7d7] to-[#ffd4ba]",
    iconBg: "bg-white/80 text-brand",
    dotClass: "bg-brand",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
        <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
        <path strokeLinecap="round" d="M6.5 3v2.5m7-2.5v2.5M7 11l2 2 4-4" />
      </svg>
    ),
  },
  {
    key: "newCustomers",
    label: "New customers",
    cardClass: "border-[#b7d9fb] bg-gradient-to-br from-[#e6f3ff] to-[#cee7ff]",
    iconBg: "bg-white/80 text-sky-700",
    dotClass: "bg-sky-600",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
        <circle cx="10" cy="7.25" r="3" />
        <path strokeLinecap="round" d="M4.5 16.5a5.5 5.5 0 0 1 11 0" />
      </svg>
    ),
  },
  {
    key: "redemptions",
    label: "Free items",
    cardClass: "border-[#a7dfc1] bg-gradient-to-br from-[#dcf6e8] to-[#c4ecd6]",
    iconBg: "bg-white/80 text-emerald-700",
    dotClass: "bg-emerald-600",
    icon: (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
        <rect x="3.5" y="8" width="13" height="8.5" rx="2" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8h15M10 8v8.5M10 8C8.5 8 7 6.8 7 5.5S8 3.5 9.2 4.3L10 5l.8-.7C12 3.5 13 4.2 13 5.5S11.5 8 10 8Z" />
      </svg>
    ),
  },
];

export function TodayNumbers() {
  const { shop } = useOwner();
  const [today, setToday] = useState<TodayStats | null>(null);
  const [error, setError] = useState("");
  const [branchId, setBranchId] = useState(ALL_BRANCHES);

  useEffect(() => {
    let active = true;
    const load = () =>
      getToday(shop.id, branchId).then(
        (numbers) => {
          if (!active) return;
          setToday(numbers);
          setError("");
        },
        (err) => active && setError(errorMessage(err)),
      );
    load();
    const timer = setInterval(load, 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [shop.id, branchId]);

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">Today</h2>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          Live
        </span>
      </div>

      <BranchChip value={branchId} onChange={setBranchId} />

      {!today && error && <LoadFailed message={error} />}

      <dl className="grid grid-cols-3 gap-2.5">
        {METRICS.map(({ key, label, cardClass, iconBg, dotClass, icon }) => (
          <div
            key={key}
            className={`flex min-h-27 flex-col justify-between rounded-2xl border p-3 shadow-2xs ${cardClass}`}
          >
            <div className="flex items-start justify-between gap-1">
              <span className={`flex h-8 w-8 items-center justify-center rounded-xl shadow-2xs ${iconBg}`}>
                {icon}
              </span>
              <span className={`mt-1 h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
            </div>
            <div className="mt-2.5">
              <dd className="text-xl font-bold tracking-tight tabular-nums text-stone-900 sm:text-2xl">
                {/* A new number comes up in place of the old one. */}
                <span key={today?.[key]} className="animate-rise inline-block">
                  {today ? today[key] : "–"}
                </span>
              </dd>
              <dt className="mt-0.5 text-[11px] font-medium leading-tight text-stone-700">
                {label}
              </dt>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
