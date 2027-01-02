"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { errorMessage } from "@/lib/api";
import {
  getVisitRequest,
  requestVisit,
  type BranchChoice,
  type Card,
  type VisitResult,
} from "@/lib/customer-api";
import { getPosition, type Position } from "@/lib/location";
import { BranchQuestion } from "./branch-question";
import { StampCard } from "./stamp-card";
import { VisitResultView } from "./visit-result";

/** How often a waiting visit asks whether the shop has answered. */
const CHECK_MS = 4000;

type View = "ask" | "waiting" | "rejected";

/**
 * Opened by the printed QR of a shop that accepts visits itself. The phone's location shows that
 * the customer is at the shop. The visit counts after the shop accepts it.
 */
export function RequestVisit({ card: startCard }: { card: Card }) {
  const shopId = startCard.shop.id;
  const [card, setCard] = useState(startCard);
  const [view, setView] = useState<View | null>(null);
  const [result, setResult] = useState<VisitResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  /** The location fits more than one branch. */
  const [question, setQuestion] = useState<{ position: Position; branches: BranchChoice[]; isOpen: boolean } | null>(null);

  // A visit sent before the page was opened again is still waiting.
  useEffect(() => {
    let active = true;
    getVisitRequest(shopId).then(
      (r) => active && setView(r.status === "waiting" ? "waiting" : "ask"),
      () => active && setView("ask"),
    );
    return () => {
      active = false;
    };
  }, [shopId]);

  useEffect(() => {
    if (view !== "waiting") return;
    let active = true;
    const check = () =>
      getVisitRequest(shopId).then(
        (r) => {
          if (!active || !r.status) return;
          setCard(r.card);
          if (r.status === "accepted") {
            setResult({ status: "counted", card: r.card, visitGapMinutes: r.visitGapMinutes });
          }
          if (r.status === "rejected") setView("rejected");
        },
        () => {}, // tries again in a moment
      );
    const timer = setInterval(() => !document.hidden && check(), CHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [view, shopId]);

  const closeQuestion = () => setQuestion((old) => old && { ...old, isOpen: false });

  async function send(known?: Position, branchId?: string) {
    setBusy(true);
    setError("");
    try {
      const position = known ?? (await getPosition());
      const answer = await requestVisit(shopId, position, branchId);
      if (answer.status === "choose_branch") {
        setQuestion({ position, branches: answer.branches, isOpen: true });
      } else {
        closeQuestion();
        const { status, ...rest } = answer;
        setCard(rest.card);
        if (status === "waiting") setView("waiting");
        else setResult({ status, ...rest });
      }
    } catch (err) {
      closeQuestion();
      setError(errorMessage(err));
    }
    setBusy(false);
  }

  if (result) return <VisitResultView result={result} />;
  if (!view) return <p className="text-stone-600">Please wait…</p>;

  if (view === "waiting") {
    return (
      <div className="stagger space-y-4">
        <Heading
          icon="clock"
          title="Waiting for the shop"
          text="Your visit is sent. It counts when the shop accepts it."
        />
        <StampCard card={card} isWaiting footer={null} />
        <p className="text-center text-[13px] text-stone-600">
          You can close this page. Your visit stays in the shop&apos;s list.
        </p>
        <CardsLink />
      </div>
    );
  }

  return (
    <div className="stagger space-y-4">
      {view === "ask" ? (
        <Heading icon="pin" title="Are you at the shop now?" text={`Send your visit to ${card.shop.name}.`} />
      ) : (
        <Heading
          icon="close"
          title="The shop did not accept this visit"
          text="Please ask at the counter. You can send it again."
        />
      )}
      <section className="space-y-3 rounded-3xl border border-stone-200/90 bg-white p-4 shadow-[0_12px_30px_-18px_rgba(28,25,23,0.22)]">
        <p className="text-[13px] text-stone-600">
          Your phone will ask for your location. We use it only to check that you are at the shop, and do not save it.
        </p>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800">
            {error}
          </p>
        )}
        <Button busy={busy} onClick={() => send()} className="w-full">
          Send my visit
        </Button>
      </section>
      <StampCard card={card} isAtPrintedQr />
      <CardsLink />
      <BranchQuestion
        isOpen={question?.isOpen ?? false}
        branches={question?.branches ?? []}
        confirmLabel="Send visit"
        busy={busy}
        onConfirm={(branchId) => question && send(question.position, branchId)}
        onClose={closeQuestion}
      />
    </div>
  );
}

function Heading({ icon, title, text }: { icon: "clock" | "pin" | "close"; title: string; text: string }) {
  return (
    <div role="status" className="flex items-center gap-3 py-0.5">
      <span
        key={icon}
        className="flex h-10 w-10 shrink-0 animate-pop items-center justify-center rounded-full bg-amber-100 text-amber-800"
      >
        <Icon name={icon} className="h-5.5 w-5.5" />
      </span>
      <div className="min-w-0">
        <h1 className="text-xl leading-tight font-bold tracking-tight text-balance text-stone-900">{title}</h1>
        <p className="mt-0.5 text-sm break-words text-stone-600">{text}</p>
      </div>
    </div>
  );
}

const CardsLink = () => (
  <Link href="/c" className={`${buttonClass("secondary")} w-full`}>
    See all my cards
  </Link>
);
