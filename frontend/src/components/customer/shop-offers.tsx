"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/ui/icon";
import type { InboxOffer } from "@/lib/customer-api";
import { formatDate } from "@/lib/time";

/** How many show before "Show all". */
const FIRST = 2;

/**
 * The shop's offers of the last 30 days, so one is not lost when the phone notification is
 * swiped away. Made for the dark card.
 */
export function ShopOffers({ offers }: { offers: InboxOffer[] }) {
  const [showAll, setShowAll] = useState(false);
  if (offers.length === 0) return null;

  const newCount = offers.filter((o) => o.isNew).length;
  const shown = showAll ? offers : offers.slice(0, FIRST);

  return (
    <div className="mt-4">
      <div className="flex items-center gap-2">
        <h3 className="text-[13px] font-semibold text-stone-300">Offers</h3>
        {newCount > 0 && (
          <span className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] leading-none font-bold text-white">
            {newCount} new
          </span>
        )}
      </div>
      <ul className="mt-2 space-y-1.5">
        {shown.map((offer) => (
          <li key={offer.id}>
            <Link
              href={`/c/offer/${offer.id}`}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-3 rounded-xl bg-white/6 p-2 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
            >
              {offer.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture, already small
                <img src={offer.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/8 text-amber-200">
                  <Icon name="bell" className="h-5 w-5" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  {offer.isNew && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="New" />}
                  <span className="truncate text-[14px] font-semibold text-white">{offer.title}</span>
                </span>
                <span className="block truncate text-xs text-stone-400">
                  {formatDate(offer.createdAt)} · {offer.body}
                </span>
              </span>
              <Icon name="arrow" className="h-4 w-4 shrink-0 text-stone-500" />
            </Link>
          </li>
        ))}
      </ul>
      {offers.length > FIRST && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowAll(!showAll);
          }}
          className="mt-1.5 min-h-9 cursor-pointer rounded-lg px-1 text-xs font-semibold text-stone-300 hover:text-white"
        >
          {showAll ? "Show less" : `Show all ${offers.length}`}
        </button>
      )}
    </div>
  );
}
