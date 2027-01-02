"use client";

import { Fragment, useState, type ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Icon, type IconName } from "@/components/ui/icon";
import type { Card, InboxOffer, PublicShop } from "@/lib/customer-api";
import { formatRupees } from "@/lib/money";
import { cardStatus, formatDays, rewardSteps, type RewardStep } from "@/lib/rewards";
import { SOCIAL_PLATFORMS } from "@/lib/social-links";
import { formatDate } from "@/lib/time";
import { RedeemNow } from "./redeem-now";
import { RewardDialog } from "./reward-dialog";
import { ShopBell } from "./shop-bell";

/**
 * A card made like a paper ticket. Only white on dark, so that the one orange thing is the note
 * on a card with a free item.
 */
export function StampCard({ card, hasNewStamp, isWaiting, isAtPrintedQr, footer, offers, onOfferRemoved }: StampCardProps) {
  const { shop, count } = card;
  return (
    <article className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#2d2521] to-[#1a1512] text-white shadow-[0_18px_34px_-18px_rgba(28,25,23,0.7)]">
      <div className="flex items-center gap-3 p-4">
        <ShopLogo
          name={shop.name}
          url={shop.logoUrl}
          className={`h-10 w-10 ${shop.logoUrl ? "" : "bg-white/12!"}`}
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[15px] leading-tight font-semibold break-words">{shop.name}</p>
          <p className="mt-0.5 text-xs text-stone-400">{lastVisitText(card)}</p>
        </div>
        {card.notificationsOn !== undefined && (
          <ShopBell shopId={shop.id} shopName={shop.name} isOn={card.notificationsOn} offers={offers} onOfferRemoved={onOfferRemoved} />
        )}
        <p className="shrink-0 rounded-full bg-white/10 px-2.5 py-1.5 text-xs leading-none font-semibold tabular-nums">
          {count}
          <span className="text-stone-400"> / {shop.visitsRequired}</span>
        </p>
      </div>
      <CardDetails card={card} hasNewStamp={hasNewStamp} isWaiting={isWaiting} isAtPrintedQr={isAtPrintedQr} footer={footer} />
    </article>
  );
}

/** Only the date: with the time, customers could work out when the next visit counts. */
export const lastVisitText = ({ lastVisitAt }: Card) =>
  lastVisitAt ? `Last visit: ${formatDate(lastVisitAt)}` : "No visits yet";

interface CardDetailsProps {
  card: Card;
  /** The last stamp was given just now, so it pops up. */
  hasNewStamp?: boolean;
  /** A visit was sent, and the shop has not accepted it yet. */
  isWaiting?: boolean;
  /** The customer just opened the printed QR, so the free item can be taken without the screen. */
  isAtPrintedQr?: boolean;
  /** Shown under the tear line instead of the shop's links. `null`: nothing under the stamps. */
  footer?: ReactNode;
  /** Shown to the right of the reward. */
  bell?: ReactNode;
}

interface StampCardProps extends Omit<CardDetailsProps, "bell"> {
  /** The shop's offers of the last 30 days, for the bell. Left out: the bell loads them. */
  offers?: InboxOffer[];
  onOfferRemoved?: (offerId: string) => void;
}

/** The part of a card under the shop name. Made for a dark background. */
export function CardDetails({
  card,
  hasNewStamp = false,
  isWaiting = false,
  isAtPrintedQr = false,
  footer,
  bell,
}: CardDetailsProps) {
  const { shop, count, takenUpTo } = card;
  const canRedeem = shop.visitMode === "approve" || (shop.visitMode === "both" && isAtPrintedQr);
  const { isReady: isRewardReady, left, reward } = cardStatus(shop, count, takenUpTo);
  const timeNote = timeText(card, isRewardReady);
  // The gift circle the customer tapped, shown in a dialog.
  const [picked, setPicked] = useState<{ reward: RewardStep | null; isOpen: boolean }>({ reward: null, isOpen: false });
  return (
    <>
      <div className="px-4 pb-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-stone-400">
              {isRewardReady
                ? "Your free item is ready"
                : `${left} more ${left === 1 ? "visit" : "visits"} to get`}
            </p>
            <p
              className={`mt-0.5 leading-tight font-bold tracking-tight text-balance break-words ${
                reward.text.length > 24 ? "text-base" : "text-xl"
              }`}
            >
              {reward.text} <span className="whitespace-nowrap">FREE</span>
            </p>
          </div>
          {bell}
        </div>
        {shop.minBill && !isRewardReady && (
          <p className="mt-1 text-[13px] text-stone-400">Bills of {formatRupees(shop.minBill)} or more count.</p>
        )}

        {timeNote && <p className="mt-1 text-[13px] text-stone-400">{timeNote}</p>}

        <Stamps
          count={count}
          total={shop.visitsRequired}
          gifts={rewardSteps(shop)}
          hasNewStamp={hasNewStamp}
          onPick={(gift) => setPicked({ reward: gift, isOpen: true })}
        />
        <RewardDialog
          isOpen={picked.isOpen}
          reward={picked.reward}
          shop={shop}
          count={count}
          takenUpTo={takenUpTo}
          onClose={() => setPicked((old) => ({ ...old, isOpen: false }))}
        />

        {isWaiting && (
          <p className="mt-4 flex items-center gap-2 rounded-xl bg-white/8 px-3 py-2.5 text-[13px] leading-snug text-stone-200">
            <Icon name="clock" className="h-4.5 w-4.5 shrink-0 text-amber-300" />1 visit is waiting for the shop
          </p>
        )}

        {isRewardReady && footer === undefined && canRedeem && (
          <div className="mt-4">
            <RedeemNow shop={shop} rewardText={reward.text} />
          </div>
        )}

        {isRewardReady && footer === undefined && !canRedeem && (
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-white/8 p-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand">
              <Icon name="qr" className="h-5 w-5" />
            </span>
            <p className="text-[13px] leading-snug text-stone-200">
              {shop.visitMode === "both"
                ? "To get it, scan the QR in the shop with your phone's camera."
                : shop.minBill
                ? "To get it, ask for the QR at the counter and scan it with your phone's camera."
                : "To get it, scan the QR on the shop counter with your phone's camera."}
            </p>
          </div>
        )}
      </div>
      {footer === undefined ? (
        <ShopLinks shop={shop} />
      ) : (
        footer && (
          <TearLine>
            <div className="p-4">{footer}</div>
          </TearLine>
        )
      )}
    </>
  );
}

/** Tells how long the customer has to fill the card, or why it is empty again. */
function timeText({ shop, count, lastDay, hasExpired }: Card, isRewardReady: boolean): string | null {
  if (!shop.rewardDays) return null;
  if (hasExpired) {
    return `The time for your last card is over, so a new one has started.${lastDay ? ` Finish it by ${formatDate(lastDay)}.` : ""}`;
  }
  if (lastDay && new Date(lastDay) > new Date()) return `Finish this card by ${formatDate(lastDay)}.`;
  if (lastDay && isRewardReady) return "The time for this card is over. After this gift a new card starts.";
  return count === 0 ? `You have ${formatDays(shop.rewardDays)} from your first visit.` : null;
}

interface StampsProps {
  count: number;
  total: number;
  /** All gifts, the free item last. Each one shows a gift that opens its details. */
  gifts: RewardStep[];
  /** The last stamp pops up. */
  hasNewStamp: boolean;
  onPick: (gift: RewardStep) => void;
}

/** Grid classes per row length, written out so Tailwind finds them. */
const COLUMNS: Record<number, string> = {
  5: "grid-cols-5 gap-y-3",
  6: "grid-cols-6 gap-y-2.5",
  7: "grid-cols-7 gap-y-2.5",
  8: "grid-cols-8 gap-y-2.5",
};

/**
 * One circle per visit, joined by a line. The last one and the smaller gifts show a gift, which
 * is a button: a tap shows what the gift is.
 * Up to 10 visits: rows of 5. More: as few rows of at most 8 as fit, filled evenly (15 is 8 + 7).
 */
function Stamps({ count, total, gifts, hasNewStamp, onPick }: StampsProps) {
  const perRow = total <= 10 ? 5 : Math.ceil(total / Math.ceil(total / 8));
  return (
    <div
      role="group"
      aria-label={`${count} of ${total} visits`}
      className={`isolate mt-4 grid ${COLUMNS[perRow]}`}
    >
      {Array.from({ length: total }, (_, i) => {
        const isDone = i < count;
        const isNext = i === count;
        const gift = gifts.find((step) => step.visits === i + 1);
        const circle = `relative z-10 flex aspect-square items-center justify-center rounded-full text-[13px] font-semibold ${
          perRow === 5 ? "w-9" : "w-7 text-xs"
        } ${hasNewStamp && i === count - 1 ? "animate-pop" : ""} ${
          isDone
            ? "bg-[#f5efe8] text-[#1f1a17]"
            : isNext
              ? "border-2 border-[#f5efe8] bg-[#2a2320] text-white"
              : "border border-[#453c37] bg-[#2a2320] text-stone-400"
        }`;
        return (
          <span key={i} className="relative flex justify-center">
            {i % perRow > 0 && (
              <span
                className={`absolute top-1/2 right-1/2 h-0.5 w-full -translate-y-1/2 ${isDone ? "bg-[#f5efe8]" : "bg-[#453c37]"}`}
              />
            )}
            {gift ? (
              <button
                type="button"
                aria-label={`Reward at visit ${gift.visits}: ${gift.text}`}
                onClick={(e) => {
                  e.stopPropagation(); // a card row must not open or close as well
                  onPick(gift);
                }}
                className={`${circle} cursor-pointer transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-95`}
              >
                <Icon name="gift" className="h-1/2 w-1/2" />
              </button>
            ) : (
              <span aria-hidden="true" className={circle}>
                {isDone ? <Icon name="check" className="h-1/2 w-1/2" /> : i + 1}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/** Call, WhatsApp and Map with their names. With social pages: only icons, with a line between them. */
function ShopLinks({ shop }: { shop: PublicShop }) {
  const links: ShopLink[] = [];
  if (shop.phone) {
    links.push(
      { label: "Call", icon: "phone", href: `tel:+91${shop.phone}` },
      { label: "WhatsApp", icon: "whatsapp", href: `https://wa.me/91${shop.phone}` },
    );
  }
  if (shop.mapsUrl) links.push({ label: "Map", icon: "pin", href: shop.mapsUrl });
  const pages = SOCIAL_PLATFORMS.flatMap(({ id, label }): ShopLink[] => {
    const href = shop.socialLinks[id];
    return href ? [{ label, icon: id, href }] : [];
  });
  if (links.length + pages.length === 0) return null;
  const hasPages = pages.length > 0;

  return (
    <TearLine>
      <div className="flex items-center justify-center px-2 py-1">
        {[...links, ...pages].map((link, i) => (
          <Fragment key={link.label}>
            {hasPages && i > 0 && <span className="h-5 w-px shrink-0 bg-white/25" aria-hidden="true" />}
            <ShopLinkButton link={link} shopName={shop.name} showName={!hasPages} />
          </Fragment>
        ))}
      </div>
    </TearLine>
  );
}

interface ShopLink {
  label: string;
  icon: IconName;
  href: string;
}

function ShopLinkButton({
  link: { label, icon, href },
  shopName,
  showName,
}: {
  link: ShopLink;
  shopName: string;
  showName: boolean;
}) {
  return (
    <a
      href={href}
      target={href.startsWith("http") ? "_blank" : undefined}
      rel="noopener noreferrer"
      aria-label={`${label}: ${shopName}`}
      title={label}
      className={`flex min-h-11 min-w-0 ${showName ? "flex-1" : "flex-[0_1_4.4375rem]"} items-center justify-center gap-1.5 rounded-xl text-[13px] font-medium text-stone-300 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white`}
    >
      <Icon name={icon} className={`shrink-0 ${showName ? "h-4 w-4" : "h-5 w-5"}`} />
      {showName && label}
    </a>
  );
}

/** The line where a ticket is torn, with a round cut on each side, and the part below it. */
function TearLine({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      <div className="mx-4 border-t-2 border-dashed border-white/12" aria-hidden="true" />
      <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-background" aria-hidden="true" />
      <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-background" aria-hidden="true" />
      {children}
    </div>
  );
}
