import type { ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import type { PublicShop } from "@/lib/customer-api";

interface Props {
  shop: PublicShop;
  count: number;
  /** The last stamp was given just now, so it pops up. */
  hasNewStamp?: boolean;
  /** Shown between the shop name and the stamps. */
  children: ReactNode;
}

/** The dark card with the shop and one stamp for each visit. The last stamp is the gift. */
export function LoyaltyCard({ shop, count, hasNewStamp = false, children }: Props) {
  const visits = shop.visitsRequired;
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1d17] via-[#1c1613] to-[#14100e] p-4 text-white shadow-[0_16px_36px_-14px_rgba(28,25,23,0.55)]">
      <div
        className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-brand/35 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative space-y-3.5">
        <div className="flex items-center gap-3">
          <ShopLogo name={shop.name} url={shop.logoUrl} className="h-10 w-10 ring-1 ring-white/15" />
          <div className="min-w-0">
            <p className="line-clamp-2 text-[15px] leading-tight font-bold break-words">{shop.name}</p>
            <p className="mt-0.5 text-xs text-stone-400">Loyalty card</p>
          </div>
        </div>

        {children}

        <div
          role="img"
          aria-label={`${count} of ${visits} visits`}
          className={visits <= 10 ? "grid grid-cols-5 gap-2.5" : "grid grid-cols-7 gap-2"}
        >
          {Array.from({ length: visits }, (_, i) => {
            const isDone = i < count;
            const isGift = i === visits - 1;
            return (
              <span
                key={i}
                className={`${hasNewStamp && i === count - 1 ? "animate-pop [animation-delay:0.45s]" : ""} mx-auto flex aspect-square w-full max-w-9 items-center justify-center rounded-full font-semibold ${
                  isGift
                    ? `bg-[#fde047] text-base ${isDone ? "ring-3 ring-[#fde047]/40" : ""}`
                    : isDone
                      ? "bg-brand text-sm text-white"
                      : "border border-dashed border-white/35 bg-white/5 text-[13px] text-stone-300"
                }`}
              >
                {isGift ? "🎁" : isDone ? "✓" : i + 1}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
