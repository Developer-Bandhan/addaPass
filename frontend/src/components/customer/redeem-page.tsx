"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ApiError, errorMessage } from "@/lib/api";
import { readCounterQr } from "@/lib/counter-qr";
import { getActiveRedemptions, getShopCard, redeem, type Card } from "@/lib/customer-api";
import { hideMessage, showError, showWaiting } from "@/lib/notify";
import { Problem } from "./problem";
import { QrScanner } from "./qr-scanner";
import { StampCard } from "./stamp-card";

/** Scan the counter QR to take the free item. Not used now, see app/c/redeem/[shopId]/page.tsx. */
export function RedeemPage() {
  const { shopId } = useParams<{ shopId: string }>();
  const router = useRouter();
  const [card, setCard] = useState<Card | null>(null);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      const data = await getShopCard(shopId);
      if (!active) return;
      if (!data.card) return router.replace(data.customerName ? `/s/${shopId}` : "/c");

      // Already redeemed, but the page was closed or reloaded before the ticket opened.
      const running = (await getActiveRedemptions()).find((r) => r.shopId === shopId);
      if (!active) return;
      if (running) router.replace(`/c/free/${running.id}`);
      else setCard(data.card);
    }

    load().catch((err) => active && setProblem(errorMessage(err)));
    return () => {
      active = false;
    };
  }, [shopId, router, attempt]);

  if (problem) {
    const retry = () => {
      setProblem("");
      setAttempt(attempt + 1);
    };
    return <Problem message={problem} onRetry={retry} />;
  }
  if (!card) return <p className="text-stone-600">Please wait…</p>;

  return (
    <div className="space-y-5">
      {card.isRewardReady ? <RedeemScanner card={card} /> : <StampCard card={card} />}
      <Link href="/c" className={`${buttonClass("secondary")} w-full`}>
        Back to my cards
      </Link>
    </div>
  );
}

function RedeemScanner({ card: { shop } }: { card: Card }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // The scanner reports the same QR many times a second. It is ignored until this time.
  const last = useRef({ text: "", ignoreUntil: 0 });

  async function onScan(text: string) {
    if (busy || (text === last.current.text && Date.now() < last.current.ignoreUntil)) return;
    // A wrong QR gets its message again if the camera still points at it after the toast is gone.
    last.current = { text, ignoreUntil: Date.now() + 6000 };

    const qr = readCounterQr(text);
    if (qr.type === "poster") {
      return showError("This is the wall poster. Please scan the QR on the counter screen.");
    }
    if (qr.type === "unknown" || qr.shopId !== shop.id) {
      return showError(`This is not the counter QR of ${shop.name}.`);
    }

    last.current.ignoreUntil = Infinity; // a counter QR is sent to the server once
    setBusy(true);
    showWaiting();
    try {
      const { redemption } = await redeem(shop.id, { token: qr.token });
      hideMessage();
      if (redemption) router.replace(`/c/free/${redemption.id}`); // always there with a token
      setBusy(false); // Next.js keeps this page in memory and may show it again
    } catch (err) {
      showError(err);
      setBusy(false);
      // After a connection problem the same QR may be tried again.
      if (!(err instanceof ApiError) || err.status === 0 || err.status >= 500) {
        last.current.ignoreUntil = Date.now() + 6000;
      }
    }
  }

  return (
    <>
      <section className="rounded-3xl bg-gradient-to-b from-[#2d2521] to-[#1a1512] p-5 text-white shadow-[0_18px_34px_-18px_rgba(28,25,23,0.7)]">
        <div className="flex items-center gap-3">
          <ShopLogo
            name={shop.name}
            url={shop.logoUrl}
            className={`h-13 w-13 ${shop.logoUrl ? "" : "bg-white/12!"}`}
          />
          <div className="min-w-0">
            <p className="line-clamp-1 text-sm break-all text-stone-400">{shop.name}</p>
            <h1
              className={`leading-tight font-bold tracking-tight break-words ${
                shop.rewardText.length > 18 ? "text-lg" : "text-2xl"
              }`}
            >
              {shop.rewardText} <span className="whitespace-nowrap">FREE</span>
            </h1>
          </div>
        </div>

        <p className="mt-5 mb-3 text-center font-medium">Scan the QR on the counter</p>
        <QrScanner onScan={onScan} />
      </section>

      <p className="flex items-center gap-3 text-sm text-stone-600">
        <Icon name="clock" className="h-6 w-6 shrink-0 text-stone-500" />
        <span>
          Scan when you are at the shop. Your ticket then stays in My cards until you get your item.
        </span>
      </p>
    </>
  );
}
