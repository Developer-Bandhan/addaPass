"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { ApiError, errorMessage } from "@/lib/api";
import {
  customerLogout,
  getActiveRedemptions,
  getCards,
  getOffers,
  type Card,
  type InboxOffer,
  type Redemption,
} from "@/lib/customer-api";
import { showError } from "@/lib/notify";
import { FeedbackBox } from "@/components/feedback/feedback-box";
import { CardList } from "./card-list";
import { CustomerLogin } from "./customer-login";
import { CustomerShell } from "./customer-shell";
import { NotificationSwitch } from "./notifications";

type State =
  | { view: "loading" }
  | { view: "login" }
  | { view: "error"; message: string }
  | {
      view: "cards";
      name: string;
      cards: Card[];
      waitingShopIds: string[];
      active: Redemption[];
      offers: InboxOffer[];
    };

/** How often a visit that waits for the shop is checked. */
const CHECK_MS = 5000;

const loadState = (): Promise<State> =>
  // Offers are extra: the cards still show when they fail to load.
  Promise.all([getCards(), getActiveRedemptions(), getOffers().catch(() => [])]).then(
    ([{ customer, cards, waitingShopIds }, active, offers]) => ({
      view: "cards",
      name: customer.name,
      cards,
      waitingShopIds,
      active,
      offers,
    }),
    (err) =>
      err instanceof ApiError && err.status === 401
        ? { view: "login" }
        : { view: "error", message: errorMessage(err) },
  );

export function MyCards() {
  const [state, setState] = useState<State>({ view: "loading" });
  const reload = useCallback(() => loadState().then(setState), []);

  useEffect(() => {
    let active = true;
    loadState().then((next) => active && setState(next));
    return () => {
      active = false;
    };
  }, []);

  // The new stamp appears by itself when the shop accepts the visit.
  const isWaiting = state.view === "cards" && state.waitingShopIds.length > 0;
  useEffect(() => {
    if (!isWaiting) return;
    let active = true;
    const check = async () => {
      if (document.hidden) return;
      const next = await loadState();
      if (active && next.view === "cards") setState(next);
    };
    const timer = setInterval(check, CHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isWaiting]);

  if (state.view !== "cards") {
    return (
      <CustomerShell>
        {state.view === "loading" && <p className="text-stone-600">Loading…</p>}
        {state.view === "login" && <CustomerLogin onLoggedIn={reload} />}
        {state.view === "error" && <LoadFailed message={state.message} onRetry={reload} />}
      </CustomerShell>
    );
  }

  const forgetOffer = (offerId: string) =>
    setState((old) =>
      old.view === "cards" ? { ...old, offers: old.offers.filter((offer) => offer.id !== offerId) } : old,
    );

  async function logout() {
    try {
      await customerLogout();
      setState({ view: "login" });
    } catch (err) {
      showError(err);
    }
  }

  const logoutButton = (
    <button
      type="button"
      onClick={logout}
      className="-my-1 -mr-2 min-h-11 shrink-0 cursor-pointer rounded-xl px-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-900"
    >
      Log out
    </button>
  );

  return (
    <CustomerShell action={logoutButton}>
      <div className="stagger space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="truncate text-[13px] text-stone-600">Hello, {state.name}</p>
            <h1 className="text-xl leading-tight font-bold tracking-tight text-stone-900">My cards</h1>
          </div>
          <NotificationSwitch />
        </div>

        {state.active.map((redemption) => (
          <Link
            key={redemption.id}
            href={`/c/free/${redemption.id}`}
            className="flex items-center gap-3.5 rounded-2xl bg-brand p-3.5 text-[15px] text-white transition-colors hover:bg-brand-dark"
          >
            <Icon name="gift" className="h-7 w-7 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold break-words">{redemption.rewardText} FREE</span>
              <span className="block text-[13px] break-words text-orange-50">
                {redemption.shopName}. Tap to show it to the shop.
              </span>
            </span>
            <Icon name="arrow" className="h-5 w-5 shrink-0" />
          </Link>
        ))}

        {state.cards.length === 0 ? <NoCards /> : (
          <CardList
            cards={state.cards}
            offers={state.offers}
            onOfferRemoved={forgetOffer}
            waitingShopIds={state.waitingShopIds}
          />
        )}

        <FeedbackBox from="customer" />
      </div>
    </CustomerShell>
  );
}

function NoCards() {
  return (
    <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-5 py-8 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
        <Icon name="qr" className="h-7 w-7" />
      </span>
      <p className="mt-3 font-bold text-stone-900">No cards yet</p>
      <p className="mt-1 text-sm text-stone-600">Scan the QR at a shop to get your first card.</p>
    </div>
  );
}
