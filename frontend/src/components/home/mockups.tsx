"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Icon } from "@/components/ui/icon";

/*
 * Small drawings of the app's screens for the home page. All names and numbers are examples,
 * and nothing here talks to the server.
 */

const INK = "#1a120d";

/** A phone with a screen. Its height comes from the screen inside. */
export function Phone({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[2.4rem] p-1.75 shadow-[0_40px_60px_-30px_rgba(42,24,14,0.65)] ${className}`}
      style={{ background: INK }}
    >
      <div className="relative h-full overflow-hidden rounded-4xl bg-[#fdf9f3]">
        <div className="absolute top-2 left-1/2 z-10 h-5 w-[38%] -translate-x-1/2 rounded-full" style={{ background: INK }} />
        <div className="h-full pt-9">{children}</div>
      </div>
    </div>
  );
}

/** A row of stamps. The new one pops in last. */
function Stamps({ count, total, isLight = false }: { count: number; total: number; isLight?: boolean }) {
  return (
    <div className="flex justify-between gap-1.5">
      {Array.from({ length: total }, (_, i) => {
        const isLast = i === total - 1;
        const isFilled = i < count;
        return (
          <span
            key={i}
            style={{ animationDelay: `${600 + i * 160}ms` }}
            className={`flex aspect-square flex-1 items-center justify-center rounded-full ${
              isFilled
                ? "animate-pop bg-brand text-white"
                : isLast
                  ? `border-2 border-dashed ${isLight ? "border-stone-300 text-stone-400" : "border-white/30 text-amber-300"}`
                  : `${isLight ? "bg-stone-100" : "bg-white/10"}`
            }`}
          >
            {isFilled ? (
              <Icon name="check" className="h-[55%] w-[55%]" />
            ) : isLast ? (
              <Icon name="gift" className="h-[55%] w-[55%]" />
            ) : null}
          </span>
        );
      })}
    </div>
  );
}

/** The customer's phone in the big picture at the top: a card one visit away. */
export function CustomerPhone() {
  return (
    // As tall as a real iPhone, not as short as the cards inside.
    <Phone className="aspect-9/19 w-53 sm:w-58">
      <div className="px-3.5 pb-4">
        <p className="text-[11px] font-medium text-stone-500">Hi Priya</p>
        <p className="text-[15px] font-bold tracking-tight text-stone-900">My cards</p>
        <div className="mt-3 rounded-2xl bg-linear-to-b from-[#2d2521] to-[#1a1512] p-3 text-white">
          <div className="flex items-center gap-2">
            <ShopLogo name="Momo Corner" url={null} className="h-7 w-7 rounded-lg! bg-white/12!" />
            <p className="flex-1 text-[12px] font-semibold">Momo Corner</p>
            <p className="rounded-full bg-white/10 px-2 py-1 text-[10px] leading-none font-semibold">
              4<span className="text-stone-400"> / 5</span>
            </p>
          </div>
          <div className="mt-3">
            <Stamps count={4} total={5} />
          </div>
          <p className="mt-2.5 text-center text-[10.5px] text-stone-300">
            1 more visit: <span className="font-semibold text-amber-300">1 Plate Momo FREE</span>
          </p>
        </div>
        {[
          ["Sharma Tea Stall", "6 / 8"],
          ["Roll House", "1 / 5"],
          ["Juice Point", "3 / 6"],
          ["Chai Adda", "2 / 10"],
        ].map(([name, count]) => (
          <div key={name} className="mt-2 flex items-center gap-2 rounded-xl bg-white p-2 shadow-2xs ring-1 ring-stone-100">
            <ShopLogo name={name} url={null} className="h-7 w-7 rounded-lg! bg-[#2d2521]!" />
            <p className="flex-1 truncate text-[11.5px] font-semibold text-stone-800">{name}</p>
            <p className="text-[11px] font-semibold text-stone-600">{count}</p>
          </div>
        ))}
      </div>
    </Phone>
  );
}

/** Faster than the real 30 seconds, so that a visitor sees the code change. */
const QR_CHANGE_MS = 5000;

/** The counter screen, with a QR that keeps changing. The shop is an example. */
export function CounterPhone({
  className = "w-53 sm:w-58",
  shop = "Momo Corner",
  reward = "1 Plate Momo",
  visits = 5,
}: {
  className?: string;
  shop?: string;
  reward?: string;
  visits?: number;
}) {
  const [turn, setTurn] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setTurn((n) => n + 1), QR_CHANGE_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <Phone className={className}>
      <div className="px-4 pb-5 text-center">
        <ShopLogo name={shop} url={null} className="mx-auto h-9 w-9 rounded-xl!" />
        <p className="mt-1.5 text-[14px] font-bold text-stone-900">{shop}</p>
        <p className="text-[11px] text-stone-500">Scan when you pay</p>
        <div className="mt-3 rounded-2xl bg-white p-2 ring-1 ring-stone-200">
          <QRCodeSVG
            key={turn} // a new code fades in
            value={`This is only a demo QR of AddaPass (${turn})`}
            marginSize={1}
            fgColor={INK}
            className="animate-fade h-auto w-full"
          />
        </div>
        <div className="mx-auto mt-3 h-1 w-24 overflow-hidden rounded-full bg-stone-200">
          <div
            key={turn}
            className="h-full origin-left rounded-full bg-brand motion-safe:animate-[shrink_5s_linear_forwards]"
          />
        </div>
        <p className="mt-2.5 text-[11px] text-stone-500">After {visits} visits get</p>
        <p className="text-[13px] font-bold text-brand">{reward} FREE</p>
      </div>
    </Phone>
  );
}

/** A screen cut off at the bottom of a step card. */
function StepScreen({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto -mb-px h-56 w-48 overflow-hidden rounded-t-[2.1rem] p-1.5 pb-0" style={{ background: INK }}>
      <div className="relative h-full overflow-hidden rounded-t-[1.75rem] bg-[#fdf9f3] px-3 pt-8">
        <div className="absolute top-2 left-1/2 h-4 w-16 -translate-x-1/2 rounded-full" style={{ background: INK }} />
        {children}
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="mt-2">
      <p className="text-[9.5px] font-medium text-stone-500">{label}</p>
      <div className="mt-0.5 flex h-7 items-center rounded-lg bg-white px-2 text-[11px] font-semibold text-stone-800 ring-1 ring-stone-200">
        {value}
      </div>
    </div>
  );
}

/** Step 1: the shop form. */
export function SetupScreen() {
  return (
    <StepScreen>
      <p className="text-[13px] font-bold text-stone-900">Your shop</p>
      <Field label="Shop name" value="Momo Corner" />
      <Field label="Free item" value="1 Plate Momo" />
      <Field
        label="Visits needed"
        value={
          <span className="flex w-full items-center justify-between">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-stone-100">–</span>5
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-stone-100">+</span>
          </span>
        }
      />
      <div className="mt-3 flex h-7 items-center justify-center rounded-lg bg-brand text-[11px] font-semibold text-white">
        Save shop
      </div>
    </StepScreen>
  );
}

/** Step 2: the counter QR. */
export function CounterScreen() {
  return (
    <StepScreen>
      <div className="text-center">
        <p className="text-[12px] font-bold text-stone-900">Momo Corner</p>
        <p className="text-[9.5px] text-stone-500">Scan when you pay</p>
        <div className="mx-auto mt-2 w-32 rounded-xl bg-white p-1.5 ring-1 ring-stone-200">
          <QRCodeSVG value="This is only a demo QR of AddaPass" marginSize={1} fgColor={INK} className="h-auto w-full" />
        </div>
        <p className="mt-2 text-[9.5px] text-stone-500">New code every 30 seconds</p>
      </div>
    </StepScreen>
  );
}

/** Step 3: the customer's phone after a scan. */
export function ScanScreen() {
  return (
    <StepScreen>
      <div className="flex items-center gap-2 rounded-xl bg-green-50 p-2 ring-1 ring-green-200">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-600 text-white">
          <Icon name="check" className="h-3.5 w-3.5" />
        </span>
        <p className="text-[11px] font-semibold text-green-900">Visit counted</p>
      </div>
      <div className="mt-2.5 rounded-xl bg-white p-2.5 ring-1 ring-stone-200">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-stone-800">Momo Corner</p>
          <p className="text-[10px] font-semibold text-stone-500">3 / 5</p>
        </div>
        <div className="mt-2">
          <Stamps count={3} total={5} isLight />
        </div>
      </div>
      <p className="mt-2.5 text-center text-[10px] text-stone-500">2 more visits for 1 Plate Momo</p>
    </StepScreen>
  );
}

/** A clock that keeps moving, so a screenshot cannot pass as the real ticket. */
function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // Only in the browser: the server's time would not match.
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  return (
    <span className="tabular-nums">
      {now ? now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "--:--:--"}
    </span>
  );
}

/** Step 4: the free item ticket. */
export function TicketScreen() {
  return (
    <StepScreen>
      <div className="overflow-hidden rounded-xl bg-white text-center ring-1 ring-stone-200">
        <div className="p-2">
          <p className="text-[9.5px] text-stone-500">Momo Corner</p>
          <p className="text-[13px] leading-tight font-bold text-stone-900">1 Plate Momo FREE</p>
        </div>
        <div className="border-t-2 border-dashed border-stone-200 p-2">
          <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-green-700">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-600" />
            <LiveClock />
          </p>
        </div>
      </div>
      <div className="mt-2.5 flex h-8 items-center justify-center rounded-lg bg-[#2a1a12] text-[11px] font-semibold text-white">
        Item given
      </div>
      <p className="mt-2 text-center text-[9.5px] text-stone-500">Works only once</p>
    </StepScreen>
  );
}

/** The automatic messages, as they arrive on a phone. */
export function AlertsPreview() {
  const alerts = ["Only 2 visits to go!", "Next visit FREE!", "Your free item is ready!"];
  return (
    <ul className="w-full max-w-72 space-y-2">
      {alerts.map((text, i) => (
        <li
          key={text}
          className="flex items-center gap-2.5 rounded-2xl bg-white/95 p-2.5 shadow-[0_12px_24px_-16px_rgba(42,24,14,0.5)] ring-1 ring-black/5"
          style={{ marginLeft: `${i * 12}px` }}
        >
          <ShopLogo name="Momo Corner" url={null} className="h-8 w-8 rounded-lg!" />
          <div className="min-w-0">
            <p className="text-[11px] text-stone-500">Momo Corner · now</p>
            <p className="truncate text-[13px] font-semibold text-stone-900">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Several rewards on one card. */
export function RewardsPreview() {
  const steps = [
    { visit: 5, name: "Masala Chai" },
    { visit: 10, name: "Masala Chai" },
    { visit: 30, name: "Momo + Chai combo", isBig: true },
  ];
  return (
    <div className="relative w-full max-w-72 pl-1">
      <div className="absolute top-4 bottom-4 left-5.25 w-0.5 bg-stone-200" aria-hidden="true" />
      <ul className="space-y-3">
        {steps.map(({ visit, name, isBig }) => (
          <li key={visit} className="relative flex items-center gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                isBig ? "bg-brand text-white" : "bg-white text-brand ring-1 ring-stone-200"
              }`}
            >
              <Icon name="gift" className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-stone-500 uppercase">Visit {visit}</p>
              <p className="text-sm font-semibold text-stone-900">{name}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
