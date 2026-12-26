"use client";

import { ShopLogo } from "@/components/shop-logo";
import { formatVisitGap } from "@/lib/time";
import { CounterPhones } from "./counter-phones";
import { useOwner } from "./owner-context";
import { QrSecurity } from "./qr-security";
import { RedeemModeSwitch } from "./redeem-mode-switch";
import { ShopForm } from "./shop-form";
import { PageHeader } from "./page-header";

export function ShopSettings() {
  const { shop, setShop } = useOwner();

  return (
    <div className="stagger space-y-5">
      <PageHeader title="Edit shop" />

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1d17] via-[#1c1613] to-[#14100e] p-4 text-white shadow-[0_14px_30px_-14px_rgba(28,25,23,0.48)]">
        <div
          className="pointer-events-none absolute -top-12 -right-8 h-32 w-32 rounded-full bg-brand/30 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3.5">
          <ShopLogo
            name={shop.name}
            url={shop.logoUrl}
            className="h-12 w-12 rounded-xl ring-1 ring-white/15"
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-bold tracking-tight text-white">{shop.name}</h2>
            <p className="mt-0.5 text-xs tabular-nums text-stone-400">+91 {shop.phone}</p>
          </div>
        </div>
        <div className="relative mt-3 flex flex-wrap gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stone-100">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
            Free: {shop.rewardText}
          </span>
          <span className="rounded-lg border border-white/10 bg-white/8 px-2.5 py-1 text-[11px] font-medium tabular-nums text-stone-300">
            {shop.visitsRequired} visits · {formatVisitGap(shop.visitGapMinutes)}
          </span>
        </div>
      </section>

      <ShopForm shop={shop} onSaved={setShop} />
      {/* A shop with the printed QR gives free items from its Requests list, and its QR never changes. */}
      {shop.visitMode === "counter" && <RedeemModeSwitch />}
      <CounterPhones />
      {shop.visitMode === "counter" && <QrSecurity />}
    </div>
  );
}
