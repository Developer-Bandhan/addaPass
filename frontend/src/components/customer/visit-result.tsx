import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { VisitResult } from "@/lib/customer-api";
import { readyReward } from "@/lib/rewards";
import { formatVisitGap } from "@/lib/time";
import { NotificationQuestion } from "./notifications";
import { RedeemNow } from "./redeem-now";
import { StampCard } from "./stamp-card";

interface Props {
  result: VisitResult;
  /** The token of the counter QR that was just scanned, if any. */
  qrToken?: string;
}

const HEADING = {
  counted: { title: "Visit counted!", text: "Thank you for coming." },
  joined: { title: "You have joined!", text: "On your next visit, scan the QR on the counter." },
  already_counted: { title: "Already counted", text: "This visit is already on your card." },
  paused: {
    title: "Visits are paused",
    text: "This shop is not counting visits right now. Your card is safe.",
  },
};

export function VisitResultView({ result, qrToken }: Props) {
  const { status, card, visitGapMinutes } = result;
  const isFirstTime = status === "joined" || (status === "counted" && card.totalVisits === 1);
  const isNew = status === "counted" || status === "joined";
  const ready = readyReward(card.shop, card.count, card.takenUpTo);

  return (
    <div className="stagger space-y-4">
      <div role="status" className="flex items-center gap-3 py-0.5">
        <span
          className={`flex h-10 w-10 shrink-0 animate-pop items-center justify-center rounded-full ${
            isNew
              ? "bg-green-600 text-white"
              : status === "paused"
                ? "bg-stone-200 text-stone-600"
                : "bg-green-100 text-green-700"
          }`}
        >
          <Icon name={status === "paused" ? "clock" : "check"} className="h-5.5 w-5.5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl leading-tight font-bold tracking-tight text-stone-900">
            {HEADING[status].title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600">{HEADING[status].text}</p>
        </div>
      </div>

      {/* The new stamp comes after the card itself is there. */}
      <div className="[&_.animate-pop]:[animation-delay:0.4s]">
        <StampCard
          card={card}
          hasNewStamp={status === "counted"}
          footer={
            ready && (qrToken || card.shop.visitMode !== "counter") ? <RedeemNow shop={card.shop} rewardText={ready.text} qrToken={qrToken} /> : null
          }
        />
      </div>

      {status === "already_counted" && <NextVisit gapMinutes={visitGapMinutes} />}

      {isFirstTime && <NotificationQuestion />}

      <Link
        href="/c"
        className="mx-auto flex min-h-11 w-fit items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-stone-700 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-brand"
      >
        See all my cards
        <Icon name="arrow" className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

/** Always the same text, so nobody can see that only a few minutes are left. */
function NextVisit({ gapMinutes }: { gapMinutes: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 text-stone-900">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
        <Icon name="clock" className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[13px] text-stone-600">Next visit counts</p>
        <p className="text-base leading-tight font-bold tabular-nums">{formatVisitGap(gapMinutes)}</p>
        <p className="text-[13px] text-stone-600">after your last visit</p>
      </div>
    </div>
  );
}
