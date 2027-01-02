import { ShopLogo } from "@/components/shop-logo";
import type { CounterData } from "./use-counter-qr";

/** The dark box with the shop's name, on the counter screen and on a staff phone. */
export const CounterHeader = ({
  shop,
  branchName,
  badge,
}: Pick<CounterData, "shop" | "branchName"> & { badge: string }) => (
  <header className="relative shrink-0 overflow-hidden rounded-3xl bg-gradient-to-br from-[#2b1d17] via-[#1c1613] to-[#14100e] p-4 text-white shadow-[0_14px_30px_-14px_rgba(28,25,23,0.5)] short:rounded-2xl short:p-3">
    <div
      className="pointer-events-none absolute -top-12 -right-8 h-36 w-36 rounded-full bg-brand/35 blur-2xl"
      aria-hidden="true"
    />
    <div className="relative flex items-center gap-3">
      <ShopLogo
        name={shop.name}
        url={shop.logoUrl}
        className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-white/15"
      />
      <div className="min-w-0 flex-1">
        <h1 className="line-clamp-2 text-lg leading-tight font-bold tracking-tight break-words text-white">{shop.name}</h1>
        <p className="truncate text-xs text-stone-400">{branchName ?? "Loyalty counter"}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stone-200">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" aria-hidden="true" />
        {badge}
      </span>
    </div>
  </header>
);
