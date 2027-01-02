"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { errorMessage } from "@/lib/api";
import { getShopCard, type PublicShop, type Card, type VisitResult } from "@/lib/customer-api";
import { JoinFlow } from "./join-flow";
import { RequestVisit } from "./request-visit";
import { Problem } from "./problem";
import { StampCard } from "./stamp-card";
import { VisitResultView } from "./visit-result";

/**
 * Opened by the printed QR. Shows the card or lets the visitor join. At a shop that accepts visits
 * itself, in all or some branches, a member can then send a visit. At other shops (old wall posters) it never adds one.
 */
export function PosterPage() {
  const { shopId } = useParams<{ shopId: string }>();
  const [data, setData] = useState<{
    shop: PublicShop;
    customerName: string | null;
    card: Card | null;
  } | null>(null);
  const [joined, setJoined] = useState<VisitResult | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    getShopCard(shopId).then(
      (d) => active && setData(d),
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [shopId, attempt]);

  if (error) {
    const retry = () => {
      setError("");
      setAttempt(attempt + 1);
    };
    return <Problem message={error} onRetry={retry} />;
  }
  const card = joined?.card ?? data?.card;
  if (card && card.shop.visitMode !== "counter") return <RequestVisit card={card} />;
  if (joined) return <VisitResultView result={joined} />;
  if (!data) return <p className="text-stone-600">Please wait…</p>;
  if (!data.card) {
    return (
      <JoinFlow
        shop={data.shop}
        customerName={data.customerName}
        source="poster"
        onDone={setJoined}
      />
    );
  }
  return (
    <div className="stagger space-y-4">
      <h1 className="text-xl font-bold tracking-tight text-stone-900">Your card</h1>
      <StampCard card={data.card} />
      <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900">
        This QR only shows your card. To count a visit, scan the QR on the counter.
      </p>
      <Link href="/c" className={`${buttonClass("secondary")} w-full`}>
        See all my cards
      </Link>
    </div>
  );
}
