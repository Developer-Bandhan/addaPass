// Shop numbers with a choice of day: Today, Yesterday, 7 days, 30 days or any day, with the change against the time before,
// a fourth card (Came back) and a visits chart. Not used: the owner wants the dashboard as it was (2026-12-21), so
// dashboard-home.tsx shows TodayNumbers again. Kept so it can be used later: remove the "// " from each line and use
// ShopNumbers in dashboard-home.tsx. The backend route it calls (GET /api/shops/:shopId/dashboard/stats) is still there.
//
// "use client";
//
// import { useEffect, useState, type ReactNode } from "react";
// import { Icon } from "@/components/ui/icon";
// import { LoadFailed } from "@/components/ui/load-failed";
// import { errorMessage } from "@/lib/api";
// import { getStats, type PeriodNumbers, type ShopStats, type StatsChoice } from "@/lib/owner-api";
// import { useOwner } from "./owner-context";
//
// interface MetricCard {
//   key: keyof PeriodNumbers;
//   label: string;
//   cardClass: string;
//   iconBg: string;
//   dotClass: string;
//   icon: ReactNode;
// }
//
// const METRICS: MetricCard[] = [
//   {
//     key: "visits",
//     label: "Visits",
//     cardClass: "border-[#f3c2a4] bg-gradient-to-br from-[#ffe7d7] to-[#ffd4ba]",
//     iconBg: "bg-white/80 text-brand",
//     dotClass: "bg-brand",
//     icon: (
//       <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
//         <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
//         <path strokeLinecap="round" d="M6.5 3v2.5m7-2.5v2.5M7 11l2 2 4-4" />
//       </svg>
//     ),
//   },
//   {
//     key: "newCustomers",
//     label: "New customers",
//     cardClass: "border-[#b7d9fb] bg-gradient-to-br from-[#e6f3ff] to-[#cee7ff]",
//     iconBg: "bg-white/80 text-sky-700",
//     dotClass: "bg-sky-600",
//     icon: (
//       <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
//         <circle cx="10" cy="7.25" r="3" />
//         <path strokeLinecap="round" d="M4.5 16.5a5.5 5.5 0 0 1 11 0" />
//       </svg>
//     ),
//   },
//   {
//     key: "redemptions",
//     label: "Free items",
//     cardClass: "border-[#a7dfc1] bg-gradient-to-br from-[#dcf6e8] to-[#c4ecd6]",
//     iconBg: "bg-white/80 text-emerald-700",
//     dotClass: "bg-emerald-600",
//     icon: (
//       <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
//         <rect x="3.5" y="8" width="13" height="8.5" rx="2" />
//         <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 8h15M10 8v8.5M10 8C8.5 8 7 6.8 7 5.5S8 3.5 9.2 4.3L10 5l.8-.7C12 3.5 13 4.2 13 5.5S11.5 8 10 8Z" />
//       </svg>
//     ),
//   },
//   {
//     key: "cameBack",
//     label: "Came back",
//     cardClass: "border-[#f2d58f] bg-gradient-to-br from-[#fff6dc] to-[#fde9b5]",
//     iconBg: "bg-white/80 text-amber-700",
//     dotClass: "bg-amber-500",
//     icon: (
//       <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
//         <path strokeLinecap="round" strokeLinejoin="round" d="M4 10a6 6 0 1 0 1.76-4.24M4 4v3.5h3.5" />
//       </svg>
//     ),
//   },
// ];
//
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
//     <section className="space-y-2.5">
//       <div className="flex items-center justify-between px-0.5">
//         <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">{title}</h2>
//         {choice.kind === "today" && (
//           <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
//             <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
//             Live
//           </span>
//         )}
//       </div>
//
//       <PeriodPicker choice={choice} onChoose={setChoice} />
//
//       {error && <LoadFailed message={error} />}
//
//       <div className={`space-y-2.5 transition-opacity ${isLoading && stats ? "opacity-60" : ""}`}>
//         <dl className="grid grid-cols-2 gap-2.5">
//           {METRICS.map(({ key: metric, label, cardClass, iconBg, dotClass, icon }) => (
//             <div key={metric} className={`flex min-h-27 flex-col justify-between rounded-2xl border p-3 shadow-2xs ${cardClass}`}>
//               <div className="flex items-start justify-between gap-1">
//                 <span className={`flex h-8 w-8 items-center justify-center rounded-xl shadow-2xs ${iconBg}`}>{icon}</span>
//                 <span className={`mt-1 h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
//               </div>
//               <div className="mt-2.5">
//                 <dd className="text-2xl font-bold tracking-tight tabular-nums text-stone-900">
//                   {/* A new number comes up in place of the old one. */}
//                   <span key={`${key}-${stats?.current[metric]}`} className="animate-rise inline-block">
//                     {stats ? stats.current[metric].toLocaleString("en-IN") : "–"}
//                   </span>
//                 </dd>
//                 <dt className="mt-0.5 text-[12px] font-semibold leading-tight text-stone-800">{label}</dt>
//                 {stats && <Change now={stats.current[metric]} before={stats.previous[metric]} compare={compare} />}
//               </div>
//             </div>
//           ))}
//         </dl>
//
//         {stats && <VisitsBars stats={stats} />}
//       </div>
//     </section>
//   );
// }
//
// /** "▲ 3 vs yesterday": more is green, fewer is red. */
// function Change({ now, before, compare }: { now: number; before: number; compare: string }) {
//   const diff = now - before;
//   if (diff === 0) return <dd className="mt-1 text-[11px] text-stone-600">Same as {compare}</dd>;
//   return (
//     <dd className={`mt-1 text-[11px] font-medium ${diff > 0 ? "text-emerald-800" : "text-red-700"}`}>
//       {diff > 0 ? "▲" : "▼"} {Math.abs(diff).toLocaleString("en-IN")} vs {compare}
//     </dd>
//   );
// }
//
// const CHIP =
//   "inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand";
// const chipClass = (isOn: boolean) =>
//   `${CHIP} ${isOn ? "border-[#2d2521] bg-[#2d2521] text-white" : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"}`;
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
//     <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Show numbers for">
//       {options.map((option) => (
//         <button
//           key={option.label}
//           type="button"
//           aria-pressed={isSame(option.choice, choice)}
//           onClick={() => onChoose(option.choice)}
//           className={chipClass(isSame(option.choice, choice))}
//         >
//           {option.label}
//         </button>
//       ))}
//       {/* The phone's own date picker opens when the chip is tapped. */}
//       <label className={`relative ${chipClass(choice.kind === "date")}`}>
//         <Icon name="clock" className="h-4 w-4" />
//         {picked ? dayName(picked, false) : "Pick a day"}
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
//     : ["12 am", "6 am", "12 pm", "6 pm"];
//
//   // The busiest hour also for 7 or 30 days: when most customers come.
//   const topHour = stats.hours.reduce((best, h) => (h.visits > best.visits ? h : best), { hour: -1, visits: 0 });
//
//   return (
//     <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
//       <div className="flex items-baseline justify-between gap-3">
//         <h3 className="text-sm font-bold tracking-tight text-stone-900">{isDays ? "Visits per day" : "Visits by hour"}</h3>
//         <p className="text-[12px] tabular-nums text-stone-500" aria-live="polite">
//           {shown ? (
//             <>
//               {shown.label}: <strong className="font-semibold text-stone-900">{shown.visits}</strong>
//             </>
//           ) : (
//             "Tap a bar"
//           )}
//         </p>
//       </div>
//
//       {max === 0 ? (
//         <p className="py-8 text-center text-sm text-stone-500">No visits in this time.</p>
//       ) : (
//         <>
//           <div className="mt-3 flex h-28 items-end gap-[2px]" onPointerLeave={() => setPicked(null)}>
//             {bars.map((bar, i) => (
//               <button
//                 key={bar.label}
//                 type="button"
//                 aria-label={`${bar.label}: ${bar.visits} visits`}
//                 onClick={() => setPicked(i)}
//                 onPointerEnter={() => setPicked(i)}
//                 className="group flex h-full min-w-0 flex-1 cursor-pointer items-end"
//               >
//                 <span
//                   className={`block w-full rounded-t-[3px] transition-colors ${
//                     picked === i ? "bg-[#2d2521]" : i === busiest ? "bg-brand" : "bg-[#f3c2a4] group-hover:bg-[#e8a57f]"
//                   }`}
//                   style={{ height: bar.visits ? `${Math.max(6, (bar.visits / max) * 100)}%` : "2px" }}
//                 />
//               </button>
//             ))}
//           </div>
//           <div className="mt-1.5 flex justify-between text-[10px] text-stone-400" aria-hidden="true">
//             {axis.map((label) => (
//               <span key={label}>{label}</span>
//             ))}
//           </div>
//
//           <p className="mt-3 flex items-center gap-2 border-t border-stone-100 pt-3 text-[13px] text-stone-700">
//             <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-hidden="true" />
//             {isDays ? (
//               <span>
//                 Busiest day: <strong className="font-semibold text-stone-900">{bars[busiest]!.label}</strong> ({max} {max === 1 ? "visit" : "visits"})
//                 {topHour.visits > 0 && (
//                   <>
//                     {" "}· most come at <strong className="font-semibold text-stone-900">{hourRange(topHour.hour)}</strong>
//                   </>
//                 )}
//               </span>
//             ) : (
//               <span>
//                 Busiest time: <strong className="font-semibold text-stone-900">{bars[busiest]!.label}</strong> ({max} {max === 1 ? "visit" : "visits"})
//               </span>
//             )}
//           </p>
//         </>
//       )}
//     </div>
//   );
// }
