"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";

/** Faster than the real 30 seconds, so that a visitor sees the code change. */
const QR_CHANGE_MS = 5000;

/** The counter phone. Its QR only says that it is a demo. */
export function CounterPreview() {
  const [turn, setTurn] = useState(1);
  useEffect(() => {
    const timer = setInterval(() => setTurn((n) => n + 1), QR_CHANGE_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-52 rounded-[2rem] bg-[#1c1613] p-2 shadow-[0_24px_40px_-20px_rgba(28,25,23,0.7)]">
      <div className="rounded-[1.5rem] bg-background px-4 pt-5 pb-4 text-center">
        <p className="text-sm font-semibold text-stone-900">Momo Corner</p>
        <p className="text-xs text-stone-600">Scan when you pay</p>
        <div className="mt-3 rounded-2xl border border-stone-200 bg-white p-2">
          <QRCodeSVG
            key={turn} // a new code fades in
            value={`This is only a demo QR of AddaPass (${turn})`}
            marginSize={1}
            className="animate-fade h-auto w-full"
          />
        </div>
        <p className="mt-3 text-xs text-stone-600">After 5 visits get</p>
        <p className="text-sm font-bold text-brand">1 Plate Momo FREE</p>
      </div>
    </div>
  );
}

/** The ticket for a free item, as the customer shows it to the shop. */
export function TicketPreview() {
  return (
    <div className="w-56 overflow-hidden rounded-3xl bg-white text-center text-stone-900 shadow-[0_24px_40px_-18px_rgba(0,0,0,0.8)]">
      <div className="px-4 pt-4 pb-3.5">
        <p className="text-xs text-stone-600">Momo Corner</p>
        <p className="mt-0.5 text-lg leading-tight font-bold tracking-tight">1 Plate Momo FREE</p>
        <p className="mt-0.5 text-xs text-stone-600">For Priya</p>
      </div>
      <div className="relative border-t-2 border-dashed border-stone-200">
        <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#1c1613]" />
        <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-[#1c1613]" />
      </div>
      <div className="flex flex-col items-center p-4">
        <QRCodeSVG value="This is only a demo ticket of AddaPass" className="h-32 w-32" />
        <p className="mt-3 rounded-full bg-green-100 px-3.5 py-1 text-[13px] font-semibold text-green-800">
          Ready to use
        </p>
      </div>
    </div>
  );
}
