"use client";

import { useState } from "react";
import type { DayVisits } from "@/lib/admin-api";
import { formatDate } from "@/lib/time";
import { Panel } from "./parts";

const visitText = (visits: number) => `${visits.toLocaleString("en-IN")} ${visits === 1 ? "visit" : "visits"}`;

/** Example: 40K */
const shortNumber = new Intl.NumberFormat("en", { notation: "compact" });

/** The top of the scale: a round number, so that the lines have easy numbers. */
function roundUp(max: number): number {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 10].map((n) => n * size).find((n) => n >= max && n % 2 === 0) ?? 10 * size;
}

/** Visits per day as bars. Touching or pointing at a day shows its number at the top. */
export function VisitsChart({ days, className }: { days: DayVisits[]; className?: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const top = roundUp(Math.max(...days.map((d) => d.visits)));
  const total = days.reduce((sum, d) => sum + d.visits, 0);
  const day = picked === null ? null : days[picked];
  const labels = [days[0], days[Math.floor(days.length / 2)], days[days.length - 1]];

  return (
    <Panel
      title="Visits per day"
      className={className}
      action={
        <p className="text-[13px] tabular-nums text-stone-500">
          {day ? (
            <>
              {formatDate(day.day)}:{" "}
              <strong className="font-semibold text-stone-900">{visitText(day.visits)}</strong>
            </>
          ) : (
            `${visitText(total)} in ${days.length} days`
          )}
        </p>
      }
    >
      <div className="px-4 pt-3 pb-4 sm:px-5" aria-hidden="true">
        <div className="flex gap-2">
          <div className="relative h-40 min-w-0 flex-1 lg:h-48">
            {[0, 0.5, 1].map((part) => (
              <div
                key={part}
                className={`absolute inset-x-0 border-t ${part === 0 ? "border-stone-300" : "border-stone-100"}`}
                style={{ bottom: `${part * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex" onPointerLeave={() => setPicked(null)}>
              {days.map(({ day: date, visits }, i) => (
                // The whole column reacts, also above a small bar.
                <div
                  key={date}
                  onPointerEnter={() => setPicked(i)}
                  onPointerDown={() => setPicked(i)}
                  className="flex h-full flex-1 items-end justify-center px-px"
                >
                  <div
                    className={`w-full max-w-5 rounded-t-[4px] transition-colors ${picked === i ? "bg-brand" : "bg-[#57493f]"}`}
                    style={{ height: `${(visits / top) * 100}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="relative w-6 text-[11px] tabular-nums text-stone-500">
            {[0, 0.5, 1].map((part) => (
              <span key={part} className="absolute left-0 translate-y-1/2 leading-none" style={{ bottom: `${part * 100}%` }}>
                {shortNumber.format(part * top)}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-2 mr-8 flex justify-between text-[11px] text-stone-500">
          {labels.map((label) => label && <span key={label.day}>{formatDate(label.day)}</span>)}
        </div>
      </div>
      <ul className="sr-only">
        {days.map(({ day: date, visits }) => (
          <li key={date}>
            {formatDate(date)}: {visitText(visits)}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
