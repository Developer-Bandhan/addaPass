"use client";

import { useState } from "react";
import { CardDetails } from "@/components/customer/stamp-card";
import { ShopLogo } from "@/components/shop-logo";
import { Icon } from "@/components/ui/icon";
import { SmoothHeight } from "@/components/ui/motion";
import type { PublicShop } from "@/lib/customer-api";

const SHOP: PublicShop = {
  id: "demo",
  name: "Momo Corner",
  logoUrl: null,
  rewardText: "1 Plate Momo",
  rewardImageUrl: null,
  visitsRequired: 5,
  extraRewards: [],
  phone: null,
  mapsUrl: null,
  socialLinks: {},
};

/** A real card to play with: every tap is one visit. Nothing is sent to the server. */
export function CardDemo() {
  const [count, setCount] = useState(3);
  const [hasNewStamp, setHasNewStamp] = useState(false);
  const isRewardReady = count === SHOP.visitsRequired;

  function handleScan() {
    setCount(isRewardReady ? 0 : count + 1);
    setHasNewStamp(!isRewardReady);
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <article className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#2d2521] to-[#1a1512] text-white shadow-[0_24px_44px_-20px_rgba(28,25,23,0.75)]">
        <div className="flex items-center gap-3 p-4">
          <ShopLogo name={SHOP.name} url={null} className="h-10 w-10 bg-white/12!" />
          <p className="min-w-0 flex-1 text-[15px] font-semibold">{SHOP.name}</p>
          <p
            className="rounded-full bg-white/10 px-2.5 py-1.5 text-xs leading-none font-semibold tabular-nums"
            aria-live="polite"
          >
            {count}
            <span className="text-stone-400"> / {SHOP.visitsRequired}</span>
          </p>
        </div>
        <SmoothHeight>
          <CardDetails
            card={{ shop: SHOP, count, isRewardReady, takenUpTo: 0, totalVisits: count, lastVisitAt: null }}
            hasNewStamp={hasNewStamp}
          />
        </SmoothHeight>
      </article>

      <button
        type="button"
        onClick={handleScan}
        className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 bg-white p-2.5 pr-4 text-left shadow-2xs transition-all hover:border-stone-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
          <Icon name={isRewardReady ? "gift" : "qr"} className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-stone-900">
            {isRewardReady ? "Take the free momo" : "Scan the counter QR"}
          </span>
          <span className="block text-[13px] text-stone-600">
            {isRewardReady ? "Then the card starts again" : "Try it: one tap is one visit"}
          </span>
        </span>
        <Icon name="arrow" className="h-4 w-4 shrink-0 text-stone-400" />
      </button>
    </div>
  );
}
