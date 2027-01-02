"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { listedTickets, useShopRequests } from "@/hooks/use-shop-requests";
import { usesMode } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

const CHECK_MS = 10_000;

/**
 * The buttons on the dark dashboard card of a shop with the printed QR. After a change to the
 * changing QR, the Requests button stays until the last waiting visit is answered.
 */
export function RequestsLinks() {
  const { shop } = useOwner();
  const { data } = useShopRequests(shop.id, CHECK_MS);
  const isApprove = usesMode(shop, "approve");
  const visits = data?.visits.length ?? 0;
  const count = visits + (isApprove ? listedTickets(data?.tickets ?? [], isApprove).length : 0);
  if (!isApprove && visits === 0) return null;

  return (
    <div className="relative mt-4 flex gap-2.5">
      <Link
        href="/owner/requests"
        className="flex min-h-11 flex-1 items-center justify-between gap-3 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-brand-dark active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="flex items-center gap-2.5">
          <Icon name="bell" className="h-4.5 w-4.5" />
          Requests
        </span>
        <span
          role="status"
          aria-label={`${count} waiting`}
          className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${count > 0 ? "bg-white text-brand" : "bg-white/20 text-white"}`}
        >
          {count}
        </span>
      </Link>
      {isApprove && (
        <Link
          href="/owner/qr"
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Icon name="qr" className="h-4.5 w-4.5" />
          Print QR
        </Link>
      )}
    </div>
  );
}
