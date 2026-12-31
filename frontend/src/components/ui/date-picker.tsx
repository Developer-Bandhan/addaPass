"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Field, inputClass } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { formatFullDate, indiaToday } from "@/lib/time";

const GAP = 6;
const EDGE = 8;
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-stone-900";

const monthName = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });

// Dates are text like "2026-12-31", so no time zone can move them to another day.
const toIso = (year: number, month: number, day: number) =>
  new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
const partsOf = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month: month - 1, day };
};
const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

/** The same day some months later. 31 January + 1 month = 28 February. */
function addMonths(date: string, count: number): string {
  const { year, month, day } = partsOf(date);
  const first = partsOf(toIso(year, month + count, 1));
  return toIso(first.year, first.month, Math.min(day, daysIn(first.year, first.month)));
}

interface PickerProps {
  /** "2026-12-31", or "" when nothing is chosen */
  value: string;
  onChange: (date: string) => void;
  /** "month": only a month is chosen, and the value becomes its first day. */
  unit?: "day" | "month";
  /** The last day that can be chosen */
  max?: string;
  /** Shows "Clear", for a date that may stay empty. */
  canClear?: boolean;
  /** Read out for the button when it has no visible label. */
  label?: string;
  /** Attributes from Field, so its label belongs to the button. */
  fieldProps?: { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };
  className: string;
  /** What the button shows */
  children: ReactNode;
}

/** A button that opens our own calendar. A tap outside, Escape or scrolling the page closes it. */
export function DatePicker({ label, fieldProps, className, children, ...calendar }: PickerProps) {
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Below the button, or above it when there is no room below.
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!isOpen || !box) return;
    const button = buttonRef.current!.getBoundingClientRect();
    const isUp = button.bottom + GAP + box.offsetHeight > innerHeight - EDGE && button.top > innerHeight - button.bottom;
    const top = isUp ? button.top - GAP - box.offsetHeight : button.bottom + GAP;
    const screenWidth = document.documentElement.clientWidth;
    box.style.top = `${Math.max(EDGE, Math.min(top, innerHeight - EDGE - box.offsetHeight))}px`;
    box.style.left = `${Math.max(EDGE, Math.min(button.left, screenWidth - box.offsetWidth - EDGE))}px`;
    box.style.transformOrigin = isUp ? "bottom left" : "top left";
    box.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true });

    const close = () => box.hidePopover();
    addEventListener("scroll", close, true);
    addEventListener("resize", close);
    return () => {
      removeEventListener("scroll", close, true);
      removeEventListener("resize", close);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        {...fieldProps}
        aria-label={label}
        aria-haspopup="dialog"
        popoverTarget={id}
        data-open={isOpen || undefined}
        className={className}
      >
        {children}
      </button>
      <div
        ref={boxRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={calendar.unit === "month" ? "Choose a month" : "Choose a date"}
        onToggle={(e) => setIsOpen(e.newState === "open")}
        className={`fixed m-0 w-76 max-w-[calc(100vw-1rem)] rounded-2xl border border-stone-200/90 bg-white p-3 text-stone-900 shadow-[0_16px_40px_-12px_rgba(28,25,23,0.3)] transition-[opacity,scale] duration-150 ease-out motion-reduce:transition-none ${
          isOpen ? "scale-100 opacity-100" : "scale-97 opacity-0"
        }`}
      >
        {/* Made new each time, so it opens at the chosen date. */}
        {isOpen && <Calendar {...calendar} onClose={() => boxRef.current?.hidePopover()} />}
      </div>
    </>
  );
}

type CalendarProps = Pick<PickerProps, "value" | "onChange" | "unit" | "max" | "canClear"> & { onClose: () => void };

function Calendar({ value, onChange, unit = "day", max, canClear, onClose }: CalendarProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [today] = useState(indiaToday);
  const limit = (date: string) => (max && date > max ? max : date);
  /** The day that the keyboard is on. The calendar shows its month. */
  const [active, setActive] = useState(() => limit(value || today));
  const [isMonths, setIsMonths] = useState(unit === "month");
  const { year, month } = partsOf(active);

  function choose(date: string) {
    onChange(date);
    onClose();
  }

  const step = isMonths ? 12 : 1;
  const nextStart = isMonths ? toIso(year + 1, 0, 1) : toIso(year, month + 1, 1);

  function onKey(event: KeyboardEvent) {
    const days: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const { day } = partsOf(active);
    let to: string;
    if (event.key in days) to = toIso(year, month, day + days[event.key]);
    else if (event.key === "PageUp") to = addMonths(active, -1);
    else if (event.key === "PageDown") to = addMonths(active, 1);
    else return;
    event.preventDefault();
    flushSync(() => setActive(limit(to)));
    gridRef.current?.querySelector<HTMLElement>("[data-start]")?.focus();
  }

  const arrow = (name: string, count: number, disabled: boolean, turn: string) => (
    <button
      type="button"
      aria-label={name}
      disabled={disabled}
      onClick={() => setActive(limit(addMonths(active, count)))}
      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-stone-600 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30 ${FOCUS}`}
    >
      <Icon name="arrow" className={`h-4 w-4 ${turn}`} />
    </button>
  );

  const cell = (isChosen: boolean, isNow: boolean) =>
    `flex h-10 cursor-pointer items-center justify-center rounded-xl text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-stone-300 ${FOCUS} ${
      isChosen
        ? "bg-brand font-semibold text-white"
        : `enabled:hover:bg-stone-100 ${isNow ? "font-bold text-brand ring-1 ring-brand/40 ring-inset" : "text-stone-800"}`
    }`;

  return (
    <>
      <div className="flex items-center justify-between">
        {arrow(isMonths ? "Year before" : "Month before", -step, false, "rotate-180")}
        {unit === "month" ? (
          <p aria-live="polite" className="text-sm font-bold">{year}</p>
        ) : (
          <button
            type="button"
            aria-label={isMonths ? "Back to the days" : `${monthName.format(new Date(active))}, choose another month`}
            onClick={() => setIsMonths(!isMonths)}
            className={`min-h-10 cursor-pointer rounded-xl px-3 text-sm font-bold hover:bg-stone-100 ${FOCUS}`}
          >
            {isMonths ? year : monthName.format(new Date(active))}
          </button>
        )}
        {arrow(isMonths ? "Year after" : "Month after", step, !!max && nextStart > max, "")}
      </div>

      {isMonths ? (
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {MONTHS.map((name, i) => {
            const start = toIso(year, i, 1);
            const isChosen = value.slice(0, 7) === start.slice(0, 7);
            return (
              <button
                key={name}
                type="button"
                data-start={i === month || undefined}
                aria-pressed={isChosen}
                disabled={!!max && start > max}
                onClick={() => {
                  if (unit === "month") return choose(start);
                  setActive(limit(start));
                  setIsMonths(false);
                }}
                className={cell(isChosen, today.slice(0, 7) === start.slice(0, 7))}
              >
                {name}
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div aria-hidden="true" className="mt-1 grid grid-cols-7 text-center text-xs font-medium text-stone-500">
            {WEEKDAYS.map((name) => (
              <span key={name} className="py-1.5">{name.slice(0, 2)}</span>
            ))}
          </div>
          {/* Always as high as six weeks, so the arrows stay in place. */}
          <div ref={gridRef} onKeyDown={onKey} className="grid min-h-60 grid-cols-7 content-start">
            {Array.from({ length: daysIn(year, month) }, (_, i) => {
              const date = toIso(year, month, i + 1);
              const weekday = new Date(date).getUTCDay();
              return (
                <button
                  key={date}
                  type="button"
                  data-start={date === active || undefined}
                  tabIndex={date === active ? 0 : -1}
                  aria-label={`${WEEKDAYS[weekday]}, ${formatFullDate(date)}`}
                  aria-pressed={date === value}
                  aria-current={date === today ? "date" : undefined}
                  disabled={!!max && date > max}
                  onClick={() => choose(date)}
                  style={i === 0 ? { gridColumnStart: weekday + 1 } : undefined}
                  className={cell(date === value, date === today)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="mt-2 flex justify-between border-t border-stone-100 pt-2">
        <button
          type="button"
          onClick={() => choose(unit === "month" ? `${today.slice(0, 7)}-01` : today)}
          className={`min-h-10 cursor-pointer rounded-xl px-3 text-[13px] font-semibold text-brand hover:bg-stone-100 ${FOCUS}`}
        >
          {unit === "month" ? "This month" : "Today"}
        </button>
        {canClear && value && (
          <button
            type="button"
            onClick={() => choose("")}
            className={`min-h-10 cursor-pointer rounded-xl px-3 text-[13px] font-semibold text-stone-600 hover:bg-stone-100 ${FOCUS}`}
          >
            Clear
          </button>
        )}
      </div>
    </>
  );
}

interface DateFieldProps extends Pick<PickerProps, "value" | "onChange" | "max" | "canClear"> {
  label: string;
  hint?: string;
}

/** A date in a form: label, button with the date, and a hint. */
export function DateField({ label, hint, value, ...picker }: DateFieldProps) {
  return (
    <Field label={label} hint={hint}>
      {(a11y) => (
        <DatePicker
          fieldProps={a11y}
          value={value}
          {...picker}
          className={`${inputClass} flex cursor-pointer items-center justify-between gap-3 text-left data-open:border-brand data-open:ring-3 data-open:ring-brand/15`}
        >
          <span className={value ? "" : "text-stone-400"}>{value ? formatFullDate(value) : "Choose a date"}</span>
          <CalendarIcon />
        </DatePicker>
      )}
    </Field>
  );
}

export const CalendarIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-4.5 w-4.5 shrink-0 text-stone-500"
    aria-hidden="true"
  >
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
