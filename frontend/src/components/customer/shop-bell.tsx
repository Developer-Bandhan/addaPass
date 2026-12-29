"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { getOffers, removeOffer, setShopNotifications, type InboxOffer } from "@/lib/customer-api";
import { showError } from "@/lib/notify";
import { formatDate } from "@/lib/time";
import { Bubble } from "./bubble";

interface Props {
  shopId: string;
  shopName: string;
  /** Messages of this shop on the phone. Its offers are in the box either way. The switch on My cards turns off all shops. */
  isOn: boolean;
  /** The shop's offers of the last 30 days. Left out: they load when the box opens. */
  offers?: InboxOffer[];
  /** The customer removed an offer. */
  onOfferRemoved?: (offerId: string) => void;
}

/**
 * The bell on a card, with the number of new offers. It opens a message box with the shop's offers,
 * so one is not lost when the phone notification is swiped away, and the switch for messages on the phone.
 */
export function ShopBell({ shopId, shopName, isOn: startOn, offers: given, onOfferRemoved }: Props) {
  const id = useId();
  const bell = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isOn, setIsOn] = useState(startOn);
  const [isBusy, setIsBusy] = useState(false);
  const [loaded, setLoaded] = useState<InboxOffer[] | null>(null);

  const [removedIds, setRemovedIds] = useState<string[]>([]);

  const offers = (loaded ?? given)?.filter((offer) => !removedIds.includes(offer.id));
  const newCount = offers?.filter((offer) => offer.isNew).length ?? 0;

  async function load() {
    try {
      setLoaded((await getOffers()).filter((offer) => offer.shopId === shopId));
    } catch (err) {
      setLoaded([]);
      showError(err);
    }
  }

  function open() {
    setIsOpen(true);
    if (!offers) void load();
  }

  async function toggle() {
    const next = !isOn;
    setIsOn(next);
    setIsBusy(true);
    try {
      await setShopNotifications(shopId, next);
    } catch (err) {
      setIsOn(!next);
      showError(err);
    }
    setIsBusy(false);
  }

  async function remove(offerId: string) {
    setRemovedIds((old) => [...old, offerId]);
    try {
      await removeOffer(offerId);
      onOfferRemoved?.(offerId);
    } catch (err) {
      setRemovedIds((old) => old.filter((id) => id !== offerId));
      showError(err);
    }
  }

  return (
    <>
      <button
        ref={bell}
        type="button"
        aria-haspopup="dialog"
        aria-label={`Notifications from ${shopName}${newCount > 0 ? `, ${newCount} new` : ""}`}
        onClick={open}
        className={`relative flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-white ${
          isOn ? "bg-white/10 text-white hover:bg-white/15" : "bg-transparent text-stone-500 ring-1 ring-white/12 hover:text-stone-300"
        }`}
      >
        <Icon name={isOn ? "bell" : "bell-off"} className="h-4.5 w-4.5" />
        {newCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-brand px-1 text-[11px] leading-none font-bold text-white tabular-nums">
            {newCount}
          </span>
        )}
      </button>

      <Bubble isOpen={isOpen} onClose={() => setIsOpen(false)} anchor={bell} labelledBy={`${id}-title`}>
        <div className="flex items-center gap-2 py-2 pr-2 pl-4">
          <h2 id={`${id}-title`} className="text-base font-bold tracking-tight">
            Notifications
          </h2>
          {newCount > 0 && (
            <span className="rounded-full bg-orange-100 px-2 py-1 text-[11px] leading-none font-bold text-brand-dark">
              {newCount} new
            </span>
          )}
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsOpen(false)}
            className="ml-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {offers && offers.length > 0 ? (
            <OfferList offers={offers} onRemove={remove} />
          ) : (
            <p className="rounded-xl bg-stone-100 px-4 py-5 text-center text-[13px] leading-snug text-stone-600">
              {offers ? "No offers right now. New ones will show here." : "Loading…"}
            </p>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          disabled={isBusy}
          onClick={toggle}
          className="flex min-h-13 shrink-0 cursor-pointer items-center gap-3 bg-stone-100 px-4 text-left transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
        >
          <span className="min-w-0 flex-1 py-2">
            <span className="block text-[13px] font-medium text-stone-700">Phone notifications</span>
            <span className="block text-xs text-stone-600">
              {isOn ? "Get new offers on your phone." : "Silent. New offers only show here."}
            </span>
          </span>
          <span
            aria-hidden="true"
            className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${isOn ? "bg-brand" : "bg-stone-300"}`}
          >
            <span className={`h-5 w-5 rounded-full bg-white transition-transform ${isOn ? "translate-x-4" : ""}`} />
          </span>
        </button>
      </Bubble>
    </>
  );
}

function OfferList({ offers, onRemove }: { offers: InboxOffer[]; onRemove: (offerId: string) => void }) {
  return (
    <ul className="space-y-1.5">
      {offers.map((offer) => (
        <li key={offer.id} className="flex items-center rounded-xl bg-stone-100">
          <Link
            href={`/c/offer/${offer.id}`}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-brand"
          >
            {offer.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- an uploaded picture, already small
              <img src={offer.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
            ) : (
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                  offer.isNew ? "bg-brand text-white" : "bg-stone-200 text-stone-500"
                }`}
              >
                <Icon name="bell" className="h-5 w-5" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                {offer.isNew && <span role="img" aria-label="New" className="h-2 w-2 shrink-0 rounded-full bg-brand" />}
                <span className="truncate text-[14px] font-semibold text-stone-900">{offer.title}</span>
              </span>
              <span className="block truncate text-xs text-stone-600">
                {formatDate(offer.createdAt)} · {offer.body}
              </span>
            </span>
          </Link>
          <button
            type="button"
            aria-label={`Delete ${offer.title}`}
            title="Delete"
            onClick={() => onRemove(offer.id)}
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <Icon name="trash" className="h-4.5 w-4.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
