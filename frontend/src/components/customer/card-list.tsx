"use client";

import { useState } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Icon } from "@/components/ui/icon";
import { Reveal } from "@/components/ui/motion";
import type { Card, InboxOffer } from "@/lib/customer-api";
import { cardStatus } from "@/lib/rewards";
import { ShopBell } from "./shop-bell";
import { CardDetails, lastVisitText, StampCard } from "./stamp-card";

/** Up to this many cards are shown in full. More than this become short rows. */
const MAX_FULL_CARDS = 2;
/** From this many cards on there is a search box. */
const MIN_CARDS_FOR_SEARCH = 6;

interface CardListProps {
  cards: Card[];
  offers?: InboxOffer[];
  onOfferRemoved?: (offerId: string) => void;
  /** Shops that have not accepted the last visit yet */
  waitingShopIds?: string[];
}

/** All cards of a customer. The server sends the last visited shop first. */
export function CardList({ cards, offers = [], onOfferRemoved, waitingShopIds = [] }: CardListProps) {
  const offersOf = (shopId: string) => offers.filter((o) => o.shopId === shopId);

  const [search, setSearch] = useState("");

  if (cards.length <= MAX_FULL_CARDS) {
    return (
      <div className="stagger space-y-4">
        {readyFirst(cards).map((card) => (
          <StampCard
            key={card.shop.id}
            card={card}
            isWaiting={waitingShopIds.includes(card.shop.id)}
            offers={offersOf(card.shop.id)}
            onOfferRemoved={onOfferRemoved}
          />
        ))}
      </div>
    );
  }

  const text = search.trim().toLowerCase();
  const found = readyFirst(cards).filter((card) => card.shop.name.toLowerCase().includes(text));

  return (
    <div className="stagger space-y-2.5">
      {cards.length >= MIN_CARDS_FOR_SEARCH && (
        <div className="relative">
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-stone-500"
          />
          <input
            type="search"
            aria-label="Search shop name"
            placeholder="Search shop name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={100}
            className="min-h-11 w-full rounded-2xl border border-stone-200 bg-white pr-4 pl-10 text-base text-stone-900 shadow-2xs placeholder:text-stone-500 focus:border-brand focus:ring-3 focus:ring-brand/15 focus:outline-none"
          />
        </div>
      )}
      {found.map((card) => (
        <CardRow
          key={card.shop.id}
          card={card}
          isWaiting={waitingShopIds.includes(card.shop.id)}
          offers={offersOf(card.shop.id)}
          onOfferRemoved={onOfferRemoved}
        />
      ))}
      {found.length === 0 && (
        <p className="py-6 text-center text-stone-600">No shop found with this name.</p>
      )}
    </div>
  );
}

/** Cards with a free item come first. The others keep their order. */
const readyFirst = (cards: Card[]) =>
  [...cards].sort((a, b) => Number(b.isRewardReady) - Number(a.isRewardReady));

/** Same speed as Reveal. */
const MORPH = "duration-400 ease-[cubic-bezier(0.45,0,0.2,1)] motion-reduce:transition-none";
/**
 * Colours change faster than the size: halfway they are grey, where no text can be read.
 * The card gets dark at once when it opens, and stays dark for a moment while it closes.
 */
const COLOUR = "duration-150 ease-linear motion-reduce:transition-none";

interface CardRowProps {
  card: Card;
  isWaiting: boolean;
  offers: InboxOffer[];
  onOfferRemoved?: (offerId: string) => void;
}

/** One short row. A tap makes the row itself grow into the full card, and back. */
function CardRow({ card, isWaiting, offers, onOfferRemoved }: CardRowProps) {
  const hasNewOffer = offers.some((o) => o.isNew);
  const { shop, count, takenUpTo } = card;
  const { isReady: isRewardReady, left, reward } = cardStatus(shop, count, takenUpTo);
  const [isOpen, setIsOpen] = useState(false);

  const colour = `${COLOUR} ${isOpen ? "" : "delay-200 motion-reduce:delay-0"}`;
  /** Two things in the same place: one for the row and one for the card. */
  const swap = (isShown: boolean) =>
    `col-start-1 row-start-1 transition-[opacity,color] ${colour} ${isShown ? "" : "opacity-0"}`;

  return (
    <article
      className={`relative isolate overflow-hidden bg-white transition-[border-radius,box-shadow] ${MORPH} ${
        isOpen
          ? "rounded-3xl shadow-[0_18px_34px_-18px_rgba(28,25,23,0.7)]"
          : "rounded-2xl shadow-[0_1px_2px_0_rgba(28,25,23,0.05)]"
      }`}
    >
      {/* The outline of the row. Not a border of the article: that would close the round cuts of the card. */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 rounded-2xl border border-stone-200" />
      {/* The dark paper of the card. A gradient cannot change smoothly, so it fades in. */}
      <div
        aria-hidden="true"
        className={`absolute inset-0 -z-10 bg-gradient-to-b from-[#2d2521] to-[#1a1512] transition-opacity ${colour} ${isOpen ? "" : "opacity-0"}`}
      />

      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex w-full cursor-pointer items-center gap-3 text-left transition-[padding] focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-brand ${MORPH} ${
          isOpen ? "p-4" : "p-2.5 pr-3"
        }`}
      >
        <ShopLogo
          name={shop.name}
          url={shop.logoUrl}
          className={`h-10 w-10 ${shop.logoUrl ? "" : `transition-colors ${colour} ${isOpen ? "bg-[#4a413c]!" : "bg-[#2d2521]!"}`}`}
        />
        <span className="min-w-0 flex-1">
          <span className={`line-clamp-2 text-[15px] leading-tight font-semibold break-words transition-colors ${colour} ${isOpen ? "text-white" : "text-stone-900"}`}>
            {shop.name}
            {hasNewOffer && (
              <span
                aria-label="New offer"
                className="ml-1.5 inline-block h-2 w-2 -translate-y-px rounded-full bg-brand align-middle"
              />
            )}
          </span>
          <span className="mt-0.5 grid text-[13px] leading-snug">
            <span aria-hidden={isOpen} className={`truncate text-stone-600 ${swap(!isOpen)}`}>
              {isRewardReady
                ? `${reward.text} is ready`
                : isWaiting
                  ? "1 visit is waiting for the shop"
                  : `${left} more ${left === 1 ? "visit" : "visits"}: ${reward.text}`}
            </span>
            <span aria-hidden={!isOpen} className={`truncate text-stone-400 ${swap(isOpen)}`}>
              {lastVisitText(card)}
            </span>
          </span>
        </span>
        <span className="grid shrink-0 items-center justify-items-end">
          {isRewardReady && (
            <span
              aria-hidden={isOpen}
              className={`rounded-full bg-brand px-2.5 py-1 text-xs leading-none font-bold text-white ${swap(!isOpen)}`}
            >
              FREE
            </span>
          )}
          <span
            aria-hidden={isRewardReady && !isOpen}
            className={`text-[13px] font-semibold tabular-nums ${isOpen ? "text-white" : "text-stone-900"} ${swap(isOpen || !isRewardReady)}`}
          >
            {count}
            <span className={`transition-colors ${colour} ${isOpen ? "text-stone-400" : "text-stone-500"}`}>
              {" "}
              / {shop.visitsRequired}
            </span>
          </span>
        </span>
        <Icon
          name="arrow"
          className={`h-4 w-4 shrink-0 text-stone-400 transition-[rotate] ${MORPH} ${isOpen ? "-rotate-90" : "rotate-90"}`}
        />
      </button>

      <Reveal isOpen={isOpen}>
        <div className="text-white">
          <CardDetails
            card={card}
            isWaiting={isWaiting}
            // The row on top is one big button, so the bell sits below it.
            bell={
              card.notificationsOn !== undefined && (
                <ShopBell
                  shopId={shop.id}
                  shopName={shop.name}
                  isOn={card.notificationsOn}
                  offers={offers}
                  onOfferRemoved={onOfferRemoved}
                />
              )
            }
          />
        </div>
      </Reveal>
    </article>
  );
}
