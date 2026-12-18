"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/api";
import { openOffer, type Card, type Offer } from "@/lib/customer-api";
import { CustomerLogin } from "./customer-login";
import { Problem } from "./problem";
import { StampCard } from "./stamp-card";

/** Opened by tapping a notification. */
export function OfferPage() {
  const { notificationId } = useParams<{ notificationId: string }>();
  const [data, setData] = useState<{ offer: Offer; card: Card } | null>(null);
  const [error, setError] = useState<{ message: string; needsLogin: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    openOffer(notificationId).then(
      (d) => active && setData(d),
      (err) =>
        active &&
        setError({
          message: errorMessage(err),
          needsLogin: err instanceof ApiError && err.status === 401,
        }),
    );
    return () => {
      active = false;
    };
  }, [notificationId, attempt]);

  const retry = async () => {
    setError(null);
    setAttempt((n) => n + 1);
  };

  if (error?.needsLogin) return <CustomerLogin onLoggedIn={retry} />;
  if (error) return <Problem message={error.message} onRetry={retry} />;
  if (!data) return <p className="text-zinc-600">Please wait…</p>;

  const { offer, card } = data;
  return (
    <div className="stagger space-y-4">
      <section className="space-y-2 rounded-2xl bg-amber-100 p-4">
        <h1 className="text-lg font-bold break-words">{offer.title}</h1>
        <p className="text-[15px] break-words whitespace-pre-line">{offer.body}</p>
        {offer.imageUrl && (
          // Already shrunk before upload, so next/image has nothing to add.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={offer.imageUrl} alt="" className="w-full rounded-xl" />
        )}
      </section>
      <StampCard card={card} />
      <Link href="/c" className={`${buttonClass("secondary")} w-full`}>
        See all my cards
      </Link>
    </div>
  );
}
