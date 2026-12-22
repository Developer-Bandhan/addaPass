"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "2026-12-05" from a year, a month (0–11) and a day. */
const isoDay = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);

const monthName = (year: number, month: number) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month, 1)));

const fullDayName = (day: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${day}T00:00:00Z`));

/**
 * The app's own calendar, in place of the phone's plain date picker (user request, 2026-12-22). It rises from the
 * bottom on a phone, where the thumb is, and sits in the middle on a computer. Days after today cannot be picked.
 * Dates are "YYYY-MM-DD" India dates.
 */
export function DayPicker({
  today,
  picked,
  onPick,
  onClose,
}: {
  today: string;
  picked: string;
  onPick: (day: string) => void;
  onClose: () => void;
}) {
  const start = picked || today;
  const [view, setView] = useState({
    year: Number(start.slice(0, 4)),
    month: Number(start.slice(5, 7)) - 1,
  });
  const panel = useRef<HTMLDivElement>(null);

  const thisMonth = {
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)) - 1,
  };
  const isThisMonth =
    view.year === thisMonth.year && view.month === thisMonth.month;
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);

  // The latest onClose, so the effect below runs only once, when the calendar opens.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  // Escape closes; the page behind does not scroll while the calendar is open. Hiding the scrollbar would move the
  // page sideways on a computer, so the same space is kept as padding. preventScroll: focusing must not scroll anything.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", onKey);
    const { overflow, paddingRight } = document.body.style;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    panel.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
    };
  }, []);

  const move = (step: number) =>
    setView(({ year, month }) => {
      const d = new Date(Date.UTC(year, month + step, 1));
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() };
    });

  // Monday first. Empty cells before the 1st.
  const firstWeekday =
    (new Date(Date.UTC(view.year, view.month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(
    Date.UTC(view.year, view.month + 1, 0),
  ).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) =>
      isoDay(view.year, view.month, i + 1),
    ),
  ];

  const pick = (day: string) => {
    onPick(day);
    onClose();
  };

  // On document.body, outside the scrolling row of chips, so nothing around it moves or cuts it.
  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-5">
      <div
        className="animate-fade absolute inset-0 bg-stone-900/35"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label="Pick a day"
        tabIndex={-1}
        className="animate-sheet sm:animate-rise relative w-full max-w-lg rounded-t-3xl bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-18px_40px_-18px_rgba(28,25,23,0.4)] outline-none sm:max-w-sm sm:rounded-3xl sm:pt-5"
      >
        {/* The little handle shows it is a sheet from the bottom. */}
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-200 sm:hidden"
          aria-hidden="true"
        />

        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold tracking-tight text-stone-900">
              Pick a day
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {picked ? fullDayName(picked) : "See the numbers for one day"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="close" className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Month, with the months before and after. */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-gradient-to-br from-[#2b1d17] to-[#14100e] p-1.5 text-white">
          <button
            type="button"
            onClick={() => move(-1)}
            aria-label="Month before"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="arrow" className="h-4.5 w-4.5 rotate-180" />
          </button>
          <p
            className="text-sm font-semibold tracking-tight"
            aria-live="polite"
          >
            {monthName(view.year, view.month)}
          </p>
          <button
            type="button"
            onClick={() => move(1)}
            disabled={isThisMonth}
            aria-label="Month after"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <Icon name="arrow" className="h-4.5 w-4.5" />
          </button>
        </div>

        <div
          className="mt-3 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-stone-400"
          aria-hidden="true"
        >
          {WEEKDAYS.map((d) => (
            <span key={d} className="py-1">
              {d.slice(0, 2)}
            </span>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-y-1">
          {cells.map((day, i) => {
            if (!day) return <span key={`empty-${i}`} />;
            const isFuture = day > today;
            const isPicked = day === picked;
            const isToday = day === today;
            return (
              <button
                key={day}
                type="button"
                disabled={isFuture}
                onClick={() => pick(day)}
                aria-label={fullDayName(day)}
                aria-pressed={isPicked}
                className={`relative mx-auto flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-default ${
                  isPicked
                    ? "bg-brand text-white shadow-[0_6px_14px_-6px_rgba(194,65,12,0.7)]"
                    : isFuture
                      ? "text-stone-300"
                      : isToday
                        ? "bg-[#ffe7d7] text-brand hover:bg-[#ffd4ba]"
                        : "text-stone-800 hover:bg-stone-100"
                }`}
              >
                {Number(day.slice(8))}
                {isToday && !isPicked && (
                  <span
                    className="absolute bottom-1 h-1 w-1 rounded-full bg-brand"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Quick picks: Yesterday is no longer a chip, so it is one tap here. */}
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-100 pt-4">
          <button
            type="button"
            onClick={() => pick(yesterday)}
            className="min-h-11 cursor-pointer rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
          >
            Yesterday
          </button>
          <button
            type="button"
            onClick={() => pick(today)}
            className="min-h-11 cursor-pointer rounded-xl bg-[#2d2521] text-sm font-semibold text-white transition-colors hover:bg-[#1c1613] focus-visible:outline-2 focus-visible:outline-brand"
          >
            Today
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
