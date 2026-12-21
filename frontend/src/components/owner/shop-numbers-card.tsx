// Second design for the shop numbers (one white card, tab bar, visits with the chart, three small numbers).
// Not used: the owner did not like it (2026-12-21). Kept so it can be used later:
// remove the "// " from each line and use ShopNumbers from this file in dashboard-home.tsx.
//
// "use client";
//
// import { useEffect, useState } from "react";
// import { LoadFailed } from "@/components/ui/load-failed";
// import { errorMessage } from "@/lib/api";
// import { getStats, type PeriodNumbers, type ShopStats, type StatsChoice } from "@/lib/owner-api";
// import { useOwner } from "./owner-context";
//
// /** The three small numbers under the chart. */
// const SMALL: { key: keyof PeriodNumbers; label: string }[] = [
//   { key: "newCustomers", label: "New customers" },
//   { key: "redemptions", label: "Free items" },
//   { key: "cameBack", label: "Came back" },
// ];
//
// /** Today's date in India, e.g. "2026-12-21", wherever the phone is. */
// const indiaDay = (daysAgo = 0) =>
//   new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - daysAgo * 86_400_000));
//
// /** "2026-12-20" as "Sat, 20 Dec". */
// const dayName = (day: string, weekday = true) =>
//   new Intl.DateTimeFormat("en-IN", {
//     timeZone: "UTC",
//     day: "numeric",
//     month: "short",
//     ...(weekday ? { weekday: "short" } : {}),
//   }).format(new Date(`${day}T00:00:00Z`));
//
// /** 18 as "6 pm", and the hour after it as a range: "6–7 pm". */
// const hourText = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
// const hourRange = (hour: number) => {
//   const next = (hour + 1) % 24;
//   const sameHalf = hour < 12 === next < 12 && next !== 0;
//   return sameHalf ? `${hour % 12 || 12}–${hourText(next)}` : `${hourText(hour)}–${hourText(next)}`;
// };
//
// type Choice = { kind: "today" } | { kind: "yesterday" } | { kind: "last"; days: 7 | 30 } | { kind: "date"; date: string };
//
// const toQuery = (choice: Choice): StatsChoice =>
//   choice.kind === "last"
//     ? { last: choice.days }
//     : { date: choice.kind === "today" ? indiaDay() : choice.kind === "yesterday" ? indiaDay(1) : choice.date };
//
// function titleOf(choice: Choice): { title: string; compare: string } {
//   switch (choice.kind) {
//     case "today":
//       return { title: "Today", compare: "yesterday" };
//     case "yesterday":
//       return { title: "Yesterday", compare: "the day before" };
//     case "last":
//       return { title: `Last ${choice.days} days`, compare: `the ${choice.days} days before` };
//     case "date":
//       return { title: dayName(choice.date), compare: "the day before" };
//   }
// }
//
// /** The shop's numbers for today, yesterday, any day, or the last 7 or 30 days. */
// export function ShopNumbers() {
//   const { shop } = useOwner();
//   const [choice, setChoice] = useState<Choice>({ kind: "today" });
//   const [result, setResult] = useState<{ key: string; stats: ShopStats } | null>(null);
//   const [error, setError] = useState("");
//   const query = toQuery(choice);
//   const key = JSON.stringify(query);
//
//   useEffect(() => {
//     let active = true;
//     const load = () =>
//       getStats(shop.id, JSON.parse(key) as StatsChoice).then(
//         (stats) => {
//           if (!active) return;
//           setResult({ key, stats });
//           setError("");
//         },
//         (err) => active && setError(errorMessage(err)),
//       );
//     load();
//     // Today keeps counting: new visits come in every 30 seconds.
//     const timer = choice.kind === "today" ? setInterval(load, 30_000) : undefined;
//     return () => {
//       active = false;
//       clearInterval(timer);
//     };
//   }, [shop.id, key, choice.kind]);
//
//   // The old numbers stay, a little faded, while new ones load, so the page does not jump.
//   const stats = result?.stats ?? null;
//   const isLoading = result?.key !== key;
//   const { title, compare } = titleOf(choice);
//
//   return (
//     <section className="overflow-hidden rounded-3xl border border-stone-200/90 bg-white shadow-2xs">
//       <div className="p-4 pb-0">
//         <div className="flex items-center justify-between gap-3">
//           <h2 className="text-[15px] font-bold tracking-tight text-stone-900">Shop numbers</h2>
//           <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
//             {choice.kind === "today" && (
//               <span className="relative flex h-2 w-2" aria-hidden="true">
//                 <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
//                 <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
//               </span>
//             )}
//             {stats ? rangeText(stats) : title}
//           </span>
//         </div>
//
//         <PeriodPicker choice={choice} onChoose={setChoice} />
//
//         {error && (
//           <div className="mt-3">
//             <LoadFailed message={error} />
//           </div>
//         )}
//       </div>
//
//       <div className={`transition-opacity ${isLoading && stats ? "opacity-50" : ""}`}>
//         <div className="px-4 pt-4">
//           <p className="text-xs font-medium text-stone-500">Visits</p>
//           <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
//             <span key={`${key}-${stats?.current.visits}`} className="animate-rise text-4xl font-bold tracking-tight tabular-nums text-stone-900">
//               {stats ? stats.current.visits.toLocaleString("en-IN") : "–"}
//             </span>
//             {stats && (
//               <span className="inline-flex items-center gap-1.5 text-xs text-stone-500">
//                 <Change now={stats.current.visits} before={stats.previous.visits} />
//                 vs {compare}
//               </span>
//             )}
//           </div>
//         </div>
//
//         {stats && <VisitsBars stats={stats} />}
//
//         <dl className="mt-4 grid grid-cols-3 divide-x divide-stone-100 border-t border-stone-100 bg-stone-50/60">
//           {SMALL.map(({ key: metric, label }) => (
//             <div key={metric} className="px-3 py-3.5">
//               <dt className="truncate text-[11px] font-medium text-stone-500">{label}</dt>
//               <dd className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
//                 <span key={`${key}-${stats?.current[metric]}`} className="animate-rise text-xl font-bold tabular-nums text-stone-900">
//                   {stats ? stats.current[metric].toLocaleString("en-IN") : "–"}
//                 </span>
//                 {stats && <Change now={stats.current[metric]} before={stats.previous[metric]} />}
//               </dd>
//             </div>
//           ))}
//         </dl>
//       </div>
//     </section>
//   );
// }
//
// /** "21 Dec" for one day, "15 – 21 Dec" for more. */
// function rangeText(stats: ShopStats) {
//   if (stats.days === 1) return dayName(stats.from);
//   const [from, to] = [dayName(stats.from, false), dayName(stats.to, false)];
//   const sameMonth = from.split(" ")[1] === to.split(" ")[1];
//   return `${sameMonth ? from.split(" ")[0] : from} – ${to}`;
// }
//
// /** A small pill with the change: green for more, red for fewer. */
// function Change({ now, before }: { now: number; before: number }) {
//   const diff = now - before;
//   const text = diff === 0 ? "Same" : `${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString("en-IN")}`;
//   const color =
//     diff === 0 ? "bg-stone-100 text-stone-600" : diff > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";
//   return (
//     <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${color}`}>
//       {diff !== 0 && <span className="sr-only">{diff > 0 ? "Up " : "Down "}</span>}
//       {text}
//     </span>
//   );
// }
//
// const TAB =
//   "flex min-h-8 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-0.5 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand";
// const tabClass = (isOn: boolean) =>
//   `${TAB} ${isOn ? "bg-white text-stone-900 shadow-xs" : "text-stone-500 hover:text-stone-800"}`;
//
// function PeriodPicker({ choice, onChoose }: { choice: Choice; onChoose: (choice: Choice) => void }) {
//   const options: { label: string; choice: Choice }[] = [
//     { label: "Today", choice: { kind: "today" } },
//     { label: "Yesterday", choice: { kind: "yesterday" } },
//     { label: "7 days", choice: { kind: "last", days: 7 } },
//     { label: "30 days", choice: { kind: "last", days: 30 } },
//   ];
//   const isSame = (a: Choice, b: Choice) => JSON.stringify(a) === JSON.stringify(b);
//   const picked = choice.kind === "date" ? choice.date : "";
//
//   return (
//     <div className="mt-3 flex gap-1.5">
//       <div className="grid flex-1 grid-cols-4 gap-0.5 rounded-xl bg-stone-100 p-1" role="group" aria-label="Show numbers for">
//         {options.map((option) => (
//           <button
//             key={option.label}
//             type="button"
//             aria-pressed={isSame(option.choice, choice)}
//             onClick={() => onChoose(option.choice)}
//             className={tabClass(isSame(option.choice, choice))}
//           >
//             {option.label}
//           </button>
//         ))}
//       </div>
//       {/* The phone's own date picker opens when this is tapped. */}
//       <label
//         className={`relative flex shrink-0 cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-xl px-2.5 text-[12.5px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-brand ${
//           picked ? "bg-[#2d2521] text-white" : "bg-stone-100 text-stone-600 hover:text-stone-900"
//         }`}
//         title="Pick a day"
//       >
//         <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
//           <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
//           <path strokeLinecap="round" d="M6.5 3v2.5m7-2.5v2.5M3 8.5h14" />
//         </svg>
//         {picked && <span>{dayName(picked, false)}</span>}
//         <input
//           type="date"
//           aria-label="Pick a day"
//           max={indiaDay()}
//           value={picked}
//           onChange={(e) => {
//             const date = e.target.value;
//             if (!date) return;
//             if (date === indiaDay()) onChoose({ kind: "today" });
//             else if (date === indiaDay(1)) onChoose({ kind: "yesterday" });
//             else if (date < indiaDay()) onChoose({ kind: "date", date });
//           }}
//           className="absolute inset-0 cursor-pointer opacity-0"
//         />
//       </label>
//     </div>
//   );
// }
//
// /** Visits per hour for one day, or per day for 7 or 30 days. A tap on a bar shows its number. */
// function VisitsBars({ stats }: { stats: ShopStats }) {
//   const [picked, setPicked] = useState<number | null>(null);
//   const isDays = stats.days > 1;
//   const bars = isDays
//     ? stats.perDay.map((d) => ({ label: dayName(d.day), visits: d.visits }))
//     : stats.hours.map((h) => ({ label: hourRange(h.hour), visits: h.visits }));
//   const max = Math.max(...bars.map((b) => b.visits));
//   const busiest = max > 0 ? bars.findIndex((b) => b.visits === max) : -1;
//   const shown = picked !== null ? bars[picked] : null;
//   const axis = isDays
//     ? [dayName(stats.perDay[0]!.day, false), dayName(stats.perDay.at(-1)!.day, false)]
//     : ["12 am", "6 am", "12 pm", "6 pm", "12 am"];
//
//   // When most customers come, also for 7 or 30 days.
//   const topHour = stats.hours.reduce((best, h) => (h.visits > best.visits ? h : best), { hour: -1, visits: 0 });
//   const plural = (n: number) => `${n} ${n === 1 ? "visit" : "visits"}`;
//
//   if (max === 0) {
//     return <p className="mx-4 mt-4 rounded-2xl bg-stone-50 py-7 text-center text-sm text-stone-500">No visits in this time.</p>;
//   }
//
//   return (
//     <div className="px-4">
//       <p className="mt-3 h-4 text-[12px] tabular-nums text-stone-500" aria-live="polite">
//         {shown ? (
//           <>
//             {shown.label} · <strong className="font-semibold text-stone-900">{plural(shown.visits)}</strong>
//           </>
//         ) : (
//           <>
//             {isDays ? "Busiest day" : "Busiest time"}:{" "}
//             <strong className="font-semibold text-stone-900">{bars[busiest]!.label}</strong>
//             {isDays && topHour.visits > 0 && <> · most come at {hourRange(topHour.hour)}</>}
//           </>
//         )}
//       </p>
//
//       <div
//         className={`relative mt-2 flex h-24 items-end ${isDays && bars.length <= 10 ? "gap-2" : "gap-[3px]"}`}
//         onPointerLeave={() => setPicked(null)}
//       >
//         {/* Light guide lines at the top and the middle. */}
//         <span className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-stone-200" aria-hidden="true" />
//         <span className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-stone-100" aria-hidden="true" />
//         {bars.map((bar, i) => (
//           <button
//             key={bar.label}
//             type="button"
//             aria-label={`${bar.label}: ${plural(bar.visits)}`}
//             onClick={() => setPicked(i)}
//             onPointerEnter={() => setPicked(i)}
//             className="relative flex h-full min-w-0 flex-1 cursor-pointer items-end"
//           >
//             <span
//               className={`block w-full rounded-t-[5px] rounded-b-[2px] transition-colors duration-150 ${
//                 picked === i ? "bg-[#2d2521]" : i === busiest ? "bg-brand" : bar.visits ? "bg-brand/25" : "bg-stone-200"
//               }`}
//               style={{ height: bar.visits ? `${Math.max(8, (bar.visits / max) * 100)}%` : "3px" }}
//             />
//           </button>
//         ))}
//       </div>
//       <div className="mt-2 flex justify-between text-[10px] font-medium text-stone-400" aria-hidden="true">
//         {axis.map((label, i) => (
//           <span key={i}>{label}</span>
//         ))}
//       </div>
//     </div>
//   );
// }
