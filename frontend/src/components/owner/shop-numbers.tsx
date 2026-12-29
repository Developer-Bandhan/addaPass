// The shop's numbers on the Reports page (/owner/reports, opened from the menu): Today, 7, 14 or 30 days or any past
// day (Yesterday removed, user, 2026-12-22), each against the same length of time just before.
// Look (user request, 2026-12-22, from a bento picture the user gave): four boxes with big numbers, in the
// dashboard's colours (user: keep the app's calm theme). Visits is the tall dark box on the left; New customers is wide on the top right; Free items and Came back are the two
// small boxes under it. The visits chart is its own white card below.
"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { errorMessage } from "@/lib/api";
import {
  getStats,
  type PeriodNumbers,
  type ShopStats,
  type StatsChoice,
} from "@/lib/owner-api";
import { DayPicker } from "./day-picker";
import { useOwner } from "./owner-context";

/** Today's date in India, e.g. "2026-12-21", wherever the phone is. */
const indiaDay = (daysAgo = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(
    new Date(Date.now() - daysAgo * 86_400_000),
  );

const dateText = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...options }).format(
    new Date(`${day}T00:00:00Z`),
  );

/** "2026-12-20" as "Sun, 20 Dec", or "20 Dec" without the weekday. */
const dayName = (day: string, weekday = true) =>
  dateText(day, {
    day: "numeric",
    month: "short",
    ...(weekday ? { weekday: "short" } : {}),
  });

/** 18 as "6 pm", and the hour after it as a range: "6–7 pm". */
const hourText = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
const hourRange = (hour: number) => {
  const next = (hour + 1) % 24;
  const sameHalf = hour < 12 === next < 12 && next !== 0;
  return sameHalf
    ? `${hour % 12 || 12}–${hourText(next)}`
    : `${hourText(hour)}–${hourText(next)}`;
};

const count = (n: number) => n.toLocaleString("en-IN");

type Choice =
  | { kind: "today" }
  | { kind: "last"; days: 7 | 14 | 30 }
  | { kind: "date"; date: string };

const toQuery = (choice: Choice): StatsChoice =>
  choice.kind === "last"
    ? { last: choice.days }
    : { date: choice.kind === "today" ? indiaDay() : choice.date };

/** The title, and what the numbers are compared with: in full, and short for the pills. */
function titleOf(choice: Choice): {
  title: string;
  compare: string;
  shortCompare: string;
} {
  switch (choice.kind) {
    case "today":
      return {
        title: "Today",
        compare: "yesterday",
        shortCompare: "yesterday",
      };
    case "last":
      return {
        title: `Last ${choice.days} days`,
        compare: `the ${choice.days} days before`,
        shortCompare: `prev ${choice.days} days`,
      };
    case "date":
      return {
        title: dayName(choice.date),
        compare: "the day before",
        shortCompare: "day before",
      };
  }
}

/** The dates the numbers cover: "16 Dec – 22 Dec", or one day. */
const rangeText = (stats: ShopStats) =>
  stats.days === 1
    ? dayName(stats.from)
    : `${dayName(stats.from, false)} – ${dayName(stats.to, false)}`;

/** The shop's numbers for today, any past day, or the last 7, 14 or 30 days. */
export function ShopNumbers() {
  const { shop } = useOwner();
  const [choice, setChoice] = useState<Choice>({ kind: "today" });
  const [result, setResult] = useState<{
    key: string;
    stats: ShopStats;
  } | null>(null);
  const [error, setError] = useState("");
  const key = JSON.stringify(toQuery(choice));

  useEffect(() => {
    let active = true;
    const load = () =>
      getStats(shop.id, JSON.parse(key) as StatsChoice).then(
        (stats) => {
          if (!active) return;
          setResult({ key, stats });
          setError("");
        },
        (err) => active && setError(errorMessage(err)),
      );
    load();
    // Today keeps counting: new visits come in every 30 seconds.
    const timer =
      choice.kind === "today" ? setInterval(load, 30_000) : undefined;
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [shop.id, key, choice.kind]);

  // The old numbers stay, a little faded, while new ones load, so the page does not jump.
  const stats = result?.stats ?? null;
  const isLoading = result?.key !== key;
  const { title, compare, shortCompare } = titleOf(choice);
  const box = { stats, numbersKey: key, compare, shortCompare };

  return (
    <section className="space-y-3">
      <PeriodPicker choice={choice} onChoose={setChoice} />

      <div className="flex items-baseline justify-between gap-3 px-0.5 pt-1">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          {title}
        </h2>
        {choice.kind === "today" ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            Live
          </span>
        ) : (
          // One picked day is already the title; for 7, 14 or 30 days the dates are shown.
          choice.kind === "last" &&
          stats && (
            <span className="text-xs tabular-nums text-stone-500">
              {rangeText(stats)}
            </span>
          )
        )}
      </div>

      {error && <LoadFailed message={error} />}

      <div
        className={`space-y-3 transition-opacity duration-200 ${isLoading && stats ? "opacity-60" : ""}`}
      >
        {/* Bento: four columns. Visits takes two columns and two rows; New customers two columns on top;
            Free items and Came back one column each under it. */}
        <dl className="grid grid-cols-4 gap-2.5">
          <Box
            {...box}
            metric="visits"
            label="Visits"
            hint="Scans at your counter"
            className="relative col-span-2 row-span-2 min-h-76 overflow-hidden bg-gradient-to-br from-[#261b16] via-[#1c1613] to-[#14100e] text-white shadow-[0_16px_36px_-14px_rgba(28,25,23,0.55)]"
            glow
            numberClass="text-white"
            sizes={["text-7xl", "text-6xl", "text-5xl"]}
            hintClass="text-stone-400"
            pillClass="border border-white/10 bg-white/10 text-stone-100"
          />
          <Box
            {...box}
            metric="newCustomers"
            label="New customers"
            hint="Joined your card"
            className="col-span-2 min-h-37 border border-[#b7d9fb] bg-gradient-to-br from-[#e6f3ff] to-[#cee7ff] text-stone-900"
            numberClass="text-stone-900"
            sizes={["text-5xl", "text-5xl", "text-4xl"]}
            hintClass="text-stone-600"
            pillClass="bg-white/75 text-stone-700"
          />
          <Box
            {...box}
            metric="redemptions"
            label="Free items"
            className="min-h-37 border border-[#a7dfc1] bg-gradient-to-br from-[#dcf6e8] to-[#c4ecd6] text-stone-900"
            numberClass="text-stone-900"
            sizes={SMALL_SIZES}
            pillClass="bg-white/75 text-emerald-800"
            small
          />
          <Box
            {...box}
            metric="cameBack"
            label="Came back"
            className="min-h-37 border border-[#f2d384] bg-gradient-to-br from-[#fff1cc] to-[#ffe4a3] text-stone-900"
            numberClass="text-stone-900"
            sizes={SMALL_SIZES}
            pillClass="bg-white/75 text-stone-700"
            small
          />
        </dl>

        {stats && <VisitsChart stats={stats} />}
        {stats && stats.branches.length > 0 && (
          <BranchNumbers branches={stats.branches} />
        )}
      </div>
    </section>
  );
}

/** Visits and free items of each branch. A closed branch shows only when it had some in this time. */
function BranchNumbers({ branches }: { branches: ShopStats["branches"] }) {
  const shown = branches.filter(
    (b) => b.isOpen || b.visits > 0 || b.redemptions > 0,
  );
  return (
    <div className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-2xs">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-xs text-stone-500">
            <th className="pb-2 text-left text-[15px] font-bold tracking-tight text-stone-900">
              Branches
            </th>
            <th className="pb-2 pl-3 text-right font-medium">Visits</th>
            <th className="pb-2 pl-3 text-right font-medium">Free items</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 border-t border-stone-100">
          {shown.map((branch, i) => (
            <tr key={i}>
              <th className="py-2.5 text-left font-medium break-words text-stone-900">
                {branch.name}
                {!branch.isOpen && (
                  <span className="font-normal text-stone-500"> (closed)</span>
                )}
              </th>
              <td className="py-2.5 pl-3 text-right font-semibold text-stone-900">
                {count(branch.visits)}
              </td>
              <td className="py-2.5 pl-3 text-right font-semibold text-stone-900">
                {count(branch.redemptions)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Number sizes for 1–2, 3, and 4 or more characters ("1,234"), so a big number still fits its box. */
type Sizes = [string, string, string];
const SMALL_SIZES: Sizes = ["text-4xl", "text-2xl", "text-xl"];

/** One bento box: the big number at the top, the name (and a line about it) at the bottom. */
function Box({
  stats,
  numbersKey,
  compare,
  shortCompare,
  metric,
  label,
  hint,
  className,
  numberClass,
  sizes,
  hintClass = "",
  pillClass,
  small = false,
  glow = false,
}: {
  stats: ShopStats | null;
  numbersKey: string;
  compare: string;
  shortCompare: string;
  metric: keyof PeriodNumbers;
  label: string;
  hint?: string;
  className: string;
  numberClass: string;
  sizes: Sizes;
  hintClass?: string;
  pillClass: string;
  small?: boolean;
  /** The soft brand-colour light in the corner, like the dashboard's dark card. */
  glow?: boolean;
}) {
  const value = stats?.current[metric];
  const text = value === undefined ? "–" : count(value);
  const size = sizes[Math.min(Math.max(text.length - 2, 0), 2)];
  return (
    <div
      className={`flex min-w-0 flex-col justify-between rounded-3xl ${small ? "p-3" : "p-4"} ${glow ? "" : "shadow-2xs"} ${className}`}
    >
      {glow && (
        <div
          className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-brand/30 blur-3xl"
          aria-hidden="true"
        />
      )}
      <dd
        className={`relative leading-none font-bold tracking-tight tabular-nums ${size} ${numberClass}`}
      >
        {/* A new number rises into place. */}
        <span
          key={`${numbersKey}-${value}`}
          className="animate-rise inline-block"
        >
          {text}
        </span>
      </dd>
      <div className="relative mt-4 min-w-0">
        <dt
          className={`font-bold leading-tight tracking-tight ${small ? "text-[13px]" : "text-lg"}`}
        >
          {label}
        </dt>
        {hint && <p className={`mt-0.5 text-xs ${hintClass}`}>{hint}</p>}
        {stats && (
          <Change
            now={stats.current[metric]}
            before={stats.previous[metric]}
            compare={compare}
            shortCompare={shortCompare}
            short={small}
            className={pillClass}
          />
        )}
      </div>
    </div>
  );
}

/** "▲ 3 vs prev 7 days"; in a small box only "▲ 3". The full sentence is for screen readers and on hover. */
function Change({
  now,
  before,
  compare,
  shortCompare,
  short,
  className,
}: {
  now: number;
  before: number;
  compare: string;
  shortCompare: string;
  short: boolean;
  className: string;
}) {
  const diff = now - before;
  const sentence =
    diff === 0
      ? `Same as ${compare}`
      : `${diff > 0 ? "Up" : "Down"} ${count(Math.abs(diff))} from ${compare}`;
  const mark =
    diff === 0 ? "=" : `${diff > 0 ? "▲" : "▼"} ${count(Math.abs(diff))}`;
  const shown = short
    ? mark
    : diff === 0
      ? `Same as ${shortCompare}`
      : `${mark} vs ${shortCompare}`;
  return (
    <p
      title={sentence}
      className={`mt-2 inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${className}`}
    >
      <span aria-hidden="true" className="truncate">
        {shown}
      </span>
      <span className="sr-only">{sentence}</span>
    </p>
  );
}

// The focus ring shows only for the keyboard, not after a tap or click, and sits on the chip's edge so the
// scrolling row does not cut it.
const CHIP =
  "inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand";
const chipClass = (isOn: boolean) =>
  `${CHIP} ${isOn ? "border-[#2d2521] bg-[#2d2521] text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"}`;

function PeriodPicker({
  choice,
  onChoose,
}: {
  choice: Choice;
  onChoose: (choice: Choice) => void;
}) {
  const options: { label: string; choice: Choice }[] = [
    { label: "Today", choice: { kind: "today" } },
    { label: "7 days", choice: { kind: "last", days: 7 } },
    { label: "14 days", choice: { kind: "last", days: 14 } },
    { label: "30 days", choice: { kind: "last", days: 30 } },
  ];
  const isSame = (a: Choice, b: Choice) =>
    JSON.stringify(a) === JSON.stringify(b);
  const picked = choice.kind === "date" ? choice.date : "";
  const [calendarOpen, setCalendarOpen] = useState(false);
  // The React Compiler keeps this function the same between renders.
  const closeCalendar = () => setCalendarOpen(false);

  return (
    <div
      className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
      role="group"
      aria-label="Show numbers for"
    >
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          aria-pressed={isSame(option.choice, choice)}
          onClick={() => onChoose(option.choice)}
          className={chipClass(isSame(option.choice, choice))}
        >
          {option.label}
        </button>
      ))}
      {/* The app's own calendar (day-picker.tsx), not the phone's plain one. */}
      <button
        type="button"
        aria-pressed={choice.kind === "date"}
        aria-haspopup="dialog"
        onClick={() => setCalendarOpen(true)}
        className={chipClass(choice.kind === "date")}
      >
        <Icon name="clock" className="h-4 w-4" />
        {picked ? dayName(picked, false) : "Pick a day"}
      </button>
      {calendarOpen && (
        <DayPicker
          today={indiaDay()}
          picked={picked}
          onPick={(date) =>
            onChoose(
              date === indiaDay() ? { kind: "today" } : { kind: "date", date },
            )
          }
          onClose={closeCalendar}
        />
      )}
    </div>
  );
}

/**
 * Visits per hour for one day, or per day for 7, 14 or 30 days. Every bar stands on a light track, so an empty
 * day still shows. A tap on a bar shows its number; the busiest bar is in the brand colour.
 */
function VisitsChart({ stats }: { stats: ShopStats }) {
  const [picked, setPicked] = useState<number | null>(null);
  const isDays = stats.days > 1;
  const bars = isDays
    ? stats.perDay.map((d) => ({
        label: dayName(d.day),
        tick: dateText(d.day, { weekday: "narrow" }),
        visits: d.visits,
      }))
    : stats.hours.map((h) => ({
        label: hourRange(h.hour),
        tick: "",
        visits: h.visits,
      }));
  const max = Math.max(...bars.map((b) => b.visits));
  const busiest = max > 0 ? bars.findIndex((b) => b.visits === max) : -1;
  const shown = picked !== null ? bars[picked] : null;
  // 7 days: a letter under every bar. More bars: only the first and last date, or the hours of the day.
  const ticksUnderBars = isDays && bars.length <= 7;
  const axis = isDays
    ? [
        dayName(stats.perDay[0]!.day, false),
        dayName(stats.perDay.at(-1)!.day, false),
      ]
    : ["12 am", "6 am", "12 pm", "6 pm"];
  const gap =
    bars.length <= 7 ? "gap-2.5" : bars.length <= 14 ? "gap-1.5" : "gap-[3px]";

  // The busiest hour also for more than one day: when most customers come.
  const topHour = stats.hours.reduce(
    (best, h) => (h.visits > best.visits ? h : best),
    { hour: -1, visits: 0 },
  );

  return (
    <div className="rounded-3xl border border-stone-200/90 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold tracking-tight text-stone-900">
            {isDays ? "Visits per day" : "Visits by hour"}
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Tap a bar to see its number
          </p>
        </div>
        <p
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs tabular-nums transition-colors ${
            shown ? "bg-[#2d2521] text-white" : "bg-stone-100 text-stone-500"
          }`}
          aria-live="polite"
        >
          {shown ? (
            <>
              {shown.label}:{" "}
              <strong className="font-semibold">{shown.visits}</strong>
            </>
          ) : (
            `Most: ${max}`
          )}
        </p>
      </div>

      {max === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500">
          No visits in this time.
        </p>
      ) : (
        <>
          <div
            className={`mt-4 flex h-32 items-end ${gap}`}
            onPointerLeave={() => setPicked(null)}
          >
            {bars.map((bar, i) => (
              <button
                key={bar.label}
                type="button"
                aria-label={`${bar.label}: ${bar.visits} visits`}
                onClick={() => setPicked(i)}
                onPointerEnter={() => setPicked(i)}
                className={`group relative flex h-full min-w-0 flex-1 cursor-pointer items-end overflow-hidden bg-stone-100 focus-visible:outline-2 focus-visible:outline-brand ${
                  bars.length <= 14 ? "rounded-lg" : "rounded-[3px]"
                }`}
              >
                <span
                  className={`block w-full transition-[height,background-color] duration-300 ${bars.length <= 14 ? "rounded-lg" : "rounded-[3px]"} ${
                    picked === i
                      ? "bg-[#2d2521]"
                      : i === busiest
                        ? "bg-brand"
                        : "bg-[#f6b79a] group-hover:bg-[#ee9d78]"
                  }`}
                  style={{
                    height: bar.visits
                      ? `${Math.max(8, (bar.visits / max) * 100)}%`
                      : "0%",
                  }}
                />
              </button>
            ))}
          </div>

          {ticksUnderBars ? (
            <div
              className={`mt-2 flex ${gap} text-center text-[11px] font-medium text-stone-400`}
              aria-hidden="true"
            >
              {bars.map((bar, i) => (
                <span
                  key={bar.label}
                  className={`flex-1 ${i === busiest ? "font-bold text-brand" : ""}`}
                >
                  {bar.tick}
                </span>
              ))}
            </div>
          ) : (
            <div
              className="mt-2 flex justify-between text-[11px] text-stone-400"
              aria-hidden="true"
            >
              {axis.map((label) => (
                <span key={label}>{label}</span>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#fff1ea] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
              <Icon name="chart" className="h-4.5 w-4.5" />
            </span>
            <p className="text-[13px] leading-snug text-stone-700">
              {isDays ? (
                <>
                  Busiest day{" "}
                  <strong className="font-semibold text-stone-900">
                    {bars[busiest]!.label}
                  </strong>{" "}
                  with {max} {max === 1 ? "visit" : "visits"}
                  {topHour.visits > 0 && (
                    <>
                      . Most come at{" "}
                      <strong className="font-semibold text-stone-900">
                        {hourRange(topHour.hour)}
                      </strong>
                    </>
                  )}
                  .
                </>
              ) : (
                <>
                  Busiest time{" "}
                  <strong className="font-semibold text-stone-900">
                    {bars[busiest]!.label}
                  </strong>{" "}
                  with {max} {max === 1 ? "visit" : "visits"}.
                </>
              )}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
