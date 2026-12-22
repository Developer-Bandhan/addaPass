"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { ApiError, APP_LOCKED_EVENT, errorMessage } from "@/lib/api";
import { getLockStatus, lockOnLeave } from "@/lib/app-lock";
import { getMe, getShops, type Owner, type Shop } from "@/lib/owner-api";
import { LockScreen } from "./lock-screen";
import { TurnedOff } from "./turned-off";
import { ShopForm } from "./shop-form";

interface OwnerData {
  owner: Owner;
  shop: Shop;
  setShop: (shop: Shop) => void;
}

const OwnerContext = createContext<OwnerData | null>(null);

/** The logged-in owner and their shop. Only inside OwnerGate. */
export function useOwner(): OwnerData {
  const data = useContext(OwnerContext);
  if (!data) throw new Error("useOwner must be used inside OwnerGate");
  return data;
}

/** Sends visitors to login, and new owners to shop setup, before showing the dashboard. */
export function OwnerGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [owner, setOwner] = useState<Owner | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  // A request failed while locked: after the unlock the page loads its data again.
  const missedRequest = useRef(false);
  const [pageKey, setPageKey] = useState(0);

  // Any request refused by the app lock shows the lock screen.
  useEffect(() => {
    const lock = () => {
      missedRequest.current = true;
      setIsLocked(true);
    };
    window.addEventListener(APP_LOCKED_EVENT, lock);
    return () => window.removeEventListener(APP_LOCKED_EVENT, lock);
  }, []);

  // Like a bank app: leaving the app locks it at once, so opening it again asks for the
  // fingerprint or face. Left open without use, the server locks it after 5 minutes.
  useEffect(() => {
    if (!owner) return;
    const check = () => {
      if (document.visibilityState === "hidden") {
        // Also hides the shop in the phone's app switcher.
        if (lockOnLeave()) setIsLocked(true);
        return;
      }
      getLockStatus().then(
        (s) => {
          if (s.isLocked) setIsLocked(true);
          if (!s.isOn) clearInterval(timer); // no lock on this phone: checking when the app comes back is enough
        },
        () => {},
      );
    };
    document.addEventListener("visibilitychange", check);
    const timer = setInterval(check, 60_000);
    check(); // learns whether the lock is on here
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(timer);
    };
  }, [owner]);

  useEffect(() => {
    let active = true;
    Promise.all([getMe(), getShops()]).then(
      ([me, shops]) => {
        if (!active) return;
        setOwner(me);
        setShop(shops[0] ?? null);
      },
      (err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 423) return; // the lock screen shows
        if (err instanceof ApiError && err.status === 401) {
          // The login page comes back here only for a scanned ticket and for paying.
          router.replace(
            `/owner/login?next=${encodeURIComponent(window.location.pathname)}`,
          );
        } else setError(errorMessage(err));
      },
    );
    return () => {
      active = false;
    };
  }, [router, attempt]);

  function unlocked() {
    setIsLocked(false);
    if (!owner)
      setAttempt(attempt + 1); // locked before the first load finished
    else if (missedRequest.current) setPageKey(pageKey + 1);
    missedRequest.current = false;
  }

  if (isLocked && !shop) return <LockScreen onUnlocked={unlocked} />;

  if (error) {
    return (
      <LoadFailed
        message={error}
        onRetry={() => {
          setError("");
          setAttempt(attempt + 1);
        }}
      />
    );
  }

  if (!owner) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading dashboard">
        <div className="flex items-center gap-3.5">
          <div className="h-14 w-14 rounded-2xl bg-stone-200/80" />
          <div className="space-y-2">
            <div className="h-5 w-40 rounded-lg bg-stone-200/80" />
            <div className="h-4 w-28 rounded-lg bg-stone-200/60" />
          </div>
        </div>
        <div className="h-24 rounded-2xl border border-stone-200/70 bg-white/80" />
        <div className="h-18 rounded-2xl bg-stone-200/70" />
        <div className="h-56 rounded-2xl border border-stone-200/70 bg-white/80" />
      </div>
    );
  }

  if (!shop) {
    return (
      <>
        <h1 className="text-xl font-semibold tracking-tight text-stone-900 sm:text-2xl">
          Set up your shop
        </h1>
        <p className="mt-1.5 mb-6 text-sm text-stone-500">
          You can change all of this later.
        </p>
        <ShopForm defaultPhone={owner.phone} onSaved={setShop} />
      </>
    );
  }

  // The admin turned the shop off: nothing else of the app can be used (the server refuses it too).
  if (shop.isTurnedOff) return <TurnedOff shop={shop} />;

  // The page stays under the lock screen, so the owner comes back to the same place.
  return (
    <OwnerContext value={{ owner, shop, setShop }}>
      <div key={pageKey} inert={isLocked}>
        {children}
      </div>
      {isLocked && <LockScreen onUnlocked={unlocked} />}
    </OwnerContext>
  );
}
