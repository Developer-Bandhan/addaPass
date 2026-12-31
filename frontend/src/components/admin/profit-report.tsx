"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { CalendarIcon, DatePicker } from "@/components/ui/date-picker";
import { Icon } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { withQuery, type ProfitNumbers, type ProfitPeriod, type ProfitReportData } from "@/lib/admin-api";
import { formatPaise } from "@/lib/money";
import { formatDate, formatFullDate, indiaToday } from "@/lib/time";
import { Empty, Loading, PageTitle, Panel, StatGrid } from "./parts";
import { ProfitCosts } from "./profit-costs";

const PERIODS: Record<ProfitPeriod, string> = { day: "Day", month: "Month", year: "Year", all: "All time" };
const WITHOUT = { owner: "New owners signing up", customer: "Logins without a shop" };
const FOCUS = "focus-visible:outline-2 focus-visible:outline-stone-900";

const monthName = new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", month: "long", year: "numeric" });

/** The same day in the period before or after. A month or year starts at its first day. */
function move(period: ProfitPeriod, date: string, step: 1 | -1): string {
  const [year, month, day] = date.split("-").map(Number);
  const next =
    period === "day"
      ? Date.UTC(year, month - 1, day + step)
      : period === "month"
        ? Date.UTC(year, month - 1 + step, 1)
        : Date.UTC(year + step, 0, 1);
  return new Date(next).toISOString().slice(0, 10);
}

/** What shops paid, what it cost, and the profit or loss: per day, month and year, and per shop. */
export function ProfitReport() {
  const [today] = useState(indiaToday);
  const [view, setView] = useState<{ period: ProfitPeriod; date: string }>({ period: "month", date: today });
  const [shop, setShop] = useState<{ id: string; name: string } | null>(null);
  const { period, date } = view;
  const { data, error, isLoading, retry } = useAdminData<ProfitReportData>(
    withQuery("/profit", { period, date, shopId: shop?.id }),
  );

  /** A row far down the page opens something new: its totals are at the top. */
  const open = (change: () => void) => () => {
    change();
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Profit" />
      <PeriodBar period={period} date={date} today={today} onChange={setView} />
      {shop && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border border-stone-200 bg-white py-1.5 pr-2 pl-4 text-sm">
          <p className="min-w-0 break-words text-stone-600">
            Only <strong className="font-semibold text-stone-900">{shop.name}</strong>
          </p>
          <div className="flex gap-1">
            <Link href={`/admin/shops/${shop.id}`} className={`flex min-h-11 items-center px-2 font-semibold underline underline-offset-2 ${FOCUS}`}>
              Open shop
            </Link>
            <button type="button" onClick={() => setShop(null)} className={`min-h-11 cursor-pointer px-2 font-semibold underline underline-offset-2 ${FOCUS}`}>
              Show all shops
            </button>
          </div>
        </div>
      )}
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-40", "h-64"]} />}
      {data && !error && (
        <div className={`space-y-4 transition-opacity lg:space-y-5 ${isLoading ? "opacity-50" : ""}`}>
          <Totals total={data.total} isOneShop={shop !== null} />
          {!shop && (
            <Panel title="Shop by shop">
              <MoneyTable
                label="Shop"
                empty="No shop paid or used an SMS in this time."
                rows={data.shops.map((row) => {
                  const { shopId, shopName } = row;
                  return {
                    ...row,
                    key: shopId ?? `without-${row.without}`,
                    name: shopName ?? WITHOUT[row.without ?? "customer"],
                    picture: shopId && <ShopLogo name={shopName ?? ""} url={row.logoUrl} className="h-8 w-8" />,
                    onOpen: shopId ? open(() => setShop({ id: shopId, name: shopName ?? "" })) : undefined,
                  };
                })}
              />
            </Panel>
          )}
          {period !== "day" && (
            <Panel title={period === "month" ? "Day by day" : "Month by month"}>
              <MoneyTable
                label={period === "month" ? "Day" : "Month"}
                empty="No payments and no costs in this time."
                rows={data.rows.map((row) => ({
                  ...row,
                  key: row.start,
                  name: period === "month" ? formatDate(row.start) : monthName.format(new Date(row.start)),
                  onOpen: open(() => setView({ period: period === "month" ? "day" : "month", date: row.start })),
                }))}
              />
            </Panel>
          )}
          <p className="px-1 text-[13px] leading-relaxed text-stone-500">
            A payment counts in full on the day it came, also when it is for many months. An SMS counts on the day it
            was sent. The Razorpay fee is worked out as 2.36% (2% + GST) of online payments.
            {!shop && " Other costs belong to no shop, so they are only in the totals."}
          </p>
        </div>
      )}
      <ProfitCosts today={today} onChanged={retry} />
    </div>
  );
}

interface PeriodBarProps {
  period: ProfitPeriod;
  date: string;
  today: string;
  onChange: (view: { period: ProfitPeriod; date: string }) => void;
}

function PeriodBar({ period, date, today, onChange }: PeriodBarProps) {
  const next = move(period, date, 1);
  const name = period === "month" ? monthName.format(new Date(date)) : formatFullDate(date);
  const arrow = (label: string, to: string, disabled: boolean, turn: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange({ period, date: to })}
      className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`}
    >
      <Icon name="arrow" className={`h-4 w-4 ${turn}`} />
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div role="radiogroup" aria-label="Period" className="flex rounded-xl bg-stone-200/60 p-1 text-[13px] font-semibold">
        {(Object.keys(PERIODS) as ProfitPeriod[]).map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={period === value}
            onClick={() => onChange({ period: value, date })}
            className={`min-h-9 cursor-pointer rounded-lg px-3 ${FOCUS} ${
              period === value ? "bg-white text-stone-900 shadow-xs" : "text-stone-600"
            }`}
          >
            {PERIODS[value]}
          </button>
        ))}
      </div>
      {period !== "all" && (
        <div className="flex items-center gap-2">
          {arrow(`${PERIODS[period]} before`, move(period, date, -1), false, "rotate-180")}
          {period === "year" ? (
            <p aria-live="polite" className="min-w-16 text-center text-sm font-semibold text-stone-900">
              {date.slice(0, 4)}
            </p>
          ) : (
            <DatePicker
              unit={period}
              value={date}
              max={today}
              label={`${PERIODS[period]}: ${name}`}
              onChange={(to) => onChange({ period, date: to })}
              className={`flex min-h-11 min-w-44 cursor-pointer items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-900 hover:bg-stone-50 data-open:border-stone-400 ${FOCUS}`}
            >
              <CalendarIcon />
              {name}
            </DatePicker>
          )}
          {arrow(`${PERIODS[period]} after`, next, next > today, "")}
        </div>
      )}
    </div>
  );
}

/** Green for a profit, red for a loss. The minus says it too, for people who do not see colours. */
const Profit = ({ amount }: { amount: number }) => (
  <span className={amount > 0 ? "text-green-700" : amount < 0 ? "text-red-700" : ""}>{formatPaise(amount)}</span>
);

const count = (n: number, one: string, many: string) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

function Totals({ total, isOneShop }: { total: ProfitNumbers; isOneShop: boolean }) {
  return (
    <StatGrid
      stats={[
        {
          label: total.profit < 0 ? "Loss" : "Profit",
          value: <Profit amount={total.profit} />,
          note: "received − all costs",
        },
        { label: "Received", value: formatPaise(total.received), note: count(total.payments, "payment", "payments") },
        { label: "OTP cost", value: formatPaise(total.smsCost), note: count(total.sms, "SMS sent", "SMS sent") },
        isOneShop
          ? { label: "Razorpay fee", value: formatPaise(total.gatewayFee) }
          : {
              label: "Fee and other costs",
              value: formatPaise(total.gatewayFee + total.other),
              note: `Razorpay ${formatPaise(total.gatewayFee)}, other ${formatPaise(total.other)}`,
            },
      ]}
    />
  );
}

interface MoneyRow extends ProfitNumbers {
  key: string;
  name: string;
  picture?: ReactNode;
  /** Shows more about this row. Without it the row cannot be opened. */
  onOpen?: () => void;
}

function MoneyTable({ label, rows, empty }: { label: string; rows: MoneyRow[]; empty: string }) {
  if (rows.length === 0) return <Empty>{empty}</Empty>;
  const cell = "py-2.5 pl-2 text-right align-top whitespace-nowrap tabular-nums";
  return (
    <table className="mt-1 w-full table-fixed text-left text-[13px] sm:text-sm">
      <thead className="text-xs text-stone-500">
        <tr>
          <th scope="col" className="w-[26%] py-2 pl-4 font-medium sm:w-2/5 sm:pl-5">{label}</th>
          <th scope="col" className="py-2 pl-2 text-right font-medium">Received</th>
          <th scope="col" className="py-2 pl-2 text-right font-medium">OTP</th>
          <th scope="col" className="w-[31%] py-2 pr-4 pl-2 text-right font-medium sm:w-1/5 sm:pr-5">Profit</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-stone-100 border-t border-stone-100">
        {rows.map((row) => (
          <tr key={row.key} className={`relative ${row.onOpen ? "hover:bg-stone-50" : ""}`}>
            <th scope="row" className="py-2.5 pl-4 align-top font-medium text-stone-900 sm:pl-5">
              <span className="flex items-start gap-2.5">
                {row.picture && <span className="hidden sm:block">{row.picture}</span>}
                <span className="min-w-0">
                  {row.onOpen ? (
                    // The button covers the whole row.
                    <button
                      type="button"
                      onClick={row.onOpen}
                      className={`cursor-pointer text-left break-words underline decoration-stone-300 underline-offset-2 after:absolute after:inset-0 ${FOCUS}`}
                    >
                      {row.name}
                    </button>
                  ) : (
                    <span className="break-words">{row.name}</span>
                  )}
                  {row.gatewayFee > 0 && (
                    <span className="block text-xs font-normal text-stone-500">Razorpay {formatPaise(row.gatewayFee)}</span>
                  )}
                  {row.other > 0 && (
                    <span className="block text-xs font-normal text-stone-500">Other {formatPaise(row.other)}</span>
                  )}
                </span>
              </span>
            </th>
            <td className={cell}>{formatPaise(row.received)}</td>
            <td className={cell}>
              {formatPaise(row.smsCost)}
              <span className="block text-xs text-stone-500">{row.sms.toLocaleString("en-IN")} SMS</span>
            </td>
            <td className={`${cell} pr-4 font-semibold sm:pr-5`}>
              <Profit amount={row.profit} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
