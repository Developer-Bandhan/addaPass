"use client";

import { useEffect, useId, useRef, type CSSProperties } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { readyReward, rewardSteps, type RewardStep } from "@/lib/rewards";

interface RewardShop {
  rewardText: string;
  rewardImageUrl?: string | null;
  visitsRequired: number;
  extraRewards: RewardStep[];
}

interface Props {
  isOpen: boolean;
  /** The gift that was tapped on the card. It stays while the dialog fades out. */
  reward: RewardStep | null;
  shop: RewardShop;
  count: number;
  /** The visits of the last smaller gift taken on this card */
  takenUpTo: number;
  onClose: () => void;
}

/** Height of the part under the tear line, where the button is. */
const STUB = 66;

/**
 * Two round cuts in the sides at the tear line, like a paper ticket. A mask makes them real
 * holes, so the page shows through whatever is behind.
 */
const TICKET_MASK: CSSProperties = (() => {
  const at = `calc(100% - ${STUB}px)`;
  const cut = (x: string) => `radial-gradient(circle 9px at ${x} ${at}, transparent 97%, #000 100%)`;
  const mask = `${cut("0")}, ${cut("100%")}`;
  return { maskImage: mask, WebkitMaskImage: mask, maskComposite: "intersect", WebkitMaskComposite: "source-in" };
})();

const STATES = {
  ready: { icon: "gift", box: "bg-amber-400 text-[#2a1a12]" },
  reached: { icon: "check", box: "bg-green-500/15 text-green-300 ring-1 ring-green-400/30" },
  taken: { icon: "check", box: "bg-white/8 text-stone-300 ring-1 ring-white/10" },
  waiting: { icon: "clock", box: "bg-white/8 text-stone-200 ring-1 ring-white/10" },
} satisfies Record<string, { icon: IconName; box: string }>;

/** Where this customer is with one gift. Same rules as lib/rewards.ts. */
function rewardState(reward: RewardStep, shop: RewardShop, count: number, takenUpTo: number) {
  const isFreeItem = reward.visits === shop.visitsRequired;
  if (readyReward(shop, count, takenUpTo)?.visits === reward.visits) {
    return { kind: "ready", text: "It's ready! Scan the QR on the shop counter to get it." } as const;
  }
  if (!isFreeItem && reward.visits <= takenUpTo) return { kind: "taken", text: "You already got this one." } as const;
  if (count >= reward.visits) return { kind: "reached", text: "Reached! You get it after the gift before it." } as const;
  const left = reward.visits - count;
  return { kind: "waiting", text: `${left} more ${left === 1 ? "visit" : "visits"} to get it.` } as const;
}

/**
 * What a gift on the card is: its picture, name and visit, and how far the customer is.
 * Opens when the customer taps a gift circle. Dark like the card, so it looks like part of it.
 */
export function RewardDialog({ isOpen, reward, shop, count, takenUpTo, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!isOpen || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  const steps = rewardSteps(shop);
  const position = reward ? steps.findIndex((step) => step.visits === reward.visits) : -1;
  const state = reward ? rewardState(reward, shop, count, takenUpTo) : null;
  const progress = reward ? Math.min(1, count / reward.visits) : 0;

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={(e) => !e.currentTarget.open && isOpen && onClose()}
      // The dialog has no padding, so a tap on the element itself is a tap outside the box.
      onClick={(e) => {
        e.stopPropagation(); // a card row under it must not open or close
        if (e.target === e.currentTarget) onClose();
      }}
      // drop-shadow, not box-shadow: it follows the cut-out sides of the ticket.
      className="pointer-events-none m-auto w-[calc(100%-3rem)] max-w-[18rem] translate-y-3 scale-95 overflow-visible bg-transparent text-left text-white opacity-0 drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)] transition-all transition-discrete duration-300 ease-out backdrop:bg-stone-950/0 backdrop:backdrop-blur-none backdrop:transition-all backdrop:transition-discrete backdrop:duration-300 open:pointer-events-auto open:translate-y-0 open:scale-100 open:opacity-100 open:backdrop:bg-stone-950/60 open:backdrop:backdrop-blur-[3px] motion-reduce:transition-none motion-reduce:backdrop:transition-none starting:open:translate-y-3 starting:open:scale-95 starting:open:opacity-0 starting:open:backdrop:bg-stone-950/0"
    >
      {reward && state && (
        <div style={TICKET_MASK} className="overflow-hidden rounded-3xl bg-linear-to-b from-[#2d2521] to-[#161210]">
          {/* The picture, inside the card with its own round corners. */}
          <div className="relative p-2 pb-0">
            <div className="relative aspect-[3/2] overflow-hidden rounded-[18px] bg-[#3a302b]">
              {reward.imageUrl ? (
                // Pictures come from our own uploads, already small JPEGs.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={reward.imageUrl} alt={reward.text} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_50%_40%,rgba(251,191,36,0.35),transparent_60%)]">
                  <span className="flex h-18 w-18 items-center justify-center rounded-full bg-white/8 text-amber-300 ring-1 ring-white/15">
                    <Icon name="gift" className="h-8 w-8" />
                  </span>
                </div>
              )}
              {/* Darker at the bottom, so the visit badge reads on any picture. */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/50 to-transparent" />

              {steps.length > 1 && (
                <span className="absolute top-2.5 left-2.5 rounded-full bg-black/45 px-2 py-0.5 text-[10.5px] font-semibold tracking-wide text-white backdrop-blur-md">
                  Reward {position + 1} of {steps.length}
                </span>
              )}
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="absolute top-2 right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-colors hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Icon name="close" className="h-3.5 w-3.5" />
              </button>
              <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#2a1a12] shadow-lg">
                <Icon name="gift" className="h-3.5 w-3.5 text-brand" />
                Visit {reward.visits}
              </span>
            </div>
          </div>

          <div className="px-4 pt-3 pb-4">
            <h2 id={`${id}-title`} className="text-lg leading-tight font-bold tracking-tight text-balance break-words">
              {reward.text}{" "}
              <span className="inline-block -translate-y-0.5 rounded-md bg-brand px-1.5 py-0.5 align-middle text-[10px] font-bold tracking-wider text-white">
                FREE
              </span>
            </h2>

            {/* How far this card is towards this gift. */}
            {state.kind !== "taken" && (
              <div className="mt-3">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-stone-400">Your visits</span>
                  <span className="font-semibold text-stone-200 tabular-nums">
                    {Math.min(count, reward.visits)} / {reward.visits}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-linear-to-r from-amber-300 to-amber-500 transition-[width] duration-700 ease-out"
                    style={{ width: `${progress * 100}%` }}
                  />
                </div>
              </div>
            )}

            <p className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[13px] leading-snug font-medium ${STATES[state.kind].box}`}>
              <Icon name={STATES[state.kind].icon} className="mt-px h-4 w-4 shrink-0" />
              {state.text}
            </p>
          </div>

          {/* The tear line, then the stub with the button. */}
          <div className="mx-3.5 border-t-2 border-dashed border-white/12" aria-hidden="true" />
          <div className="flex items-center px-3.5" style={{ height: STUB - 2 }}>
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl bg-white text-sm font-semibold text-[#2a1a12] transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.99]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
