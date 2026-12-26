"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { useNow } from "@/hooks/use-now";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { errorMessage } from "@/lib/api";
import { getRedemption, giveRedemption, type Redemption } from "@/lib/customer-api";
import { showError } from "@/lib/notify";
import { formatDateTime } from "@/lib/time";
import { CustomerShell } from "./customer-shell";
import { Problem } from "./problem";
import { RoundClock } from "./round-clock";

/** How often an unused ticket asks whether the shop has given the item. */
const CHECK_MS = 3000;

/** The ticket that the customer shows to the shop. */
export function FreeItemScreen() {
  const { redemptionId } = useParams<{ redemptionId: string }>();
  const [ticket, setTicket] = useState<Redemption | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const isFinished = ticket !== null && ticket.status !== "active";

  useEffect(() => {
    if (isFinished) return;
    let active = true;
    const load = () =>
      getRedemption(redemptionId).then(
        (next) => active && setTicket(next),
        (err) => active && setError(errorMessage(err)),
      );
    load();
    const timer = setInterval(() => !document.hidden && load(), CHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [redemptionId, attempt, isFinished]);

  // Once the ticket is there, a lost connection must not take it away.
  if (ticket) return <Screen ticket={ticket} onChange={setTicket} />;
  return (
    <CustomerShell>
      {error ? (
        <Problem
          message={error}
          onRetry={() => {
            setError("");
            setAttempt(attempt + 1);
          }}
        />
      ) : (
        <p className="text-zinc-600">Please wait…</p>
      )}
    </CustomerShell>
  );
}

interface ScreenProps {
  ticket: Redemption;
  onChange: (ticket: Redemption) => void;
}

function Screen({ ticket, onChange }: ScreenProps) {
  useWakeLock();

  if (ticket.status === "given") {
    return (
      <Frame title="Free item given">
        <Ticket ticket={ticket} isUsed>
          <span className="flex h-20 w-20 animate-pop items-center justify-center rounded-full bg-green-600 text-white [animation-delay:0.2s]">
            <Icon name="check" className="h-11 w-11" />
          </span>
          <p className="mt-4 text-lg font-bold">Enjoy your food!</p>
          {ticket.givenAt && (
            <p className="mt-0.5 text-sm text-stone-600">Given on {formatDateTime(ticket.givenAt)}</p>
          )}
        </Ticket>
      </Frame>
    );
  }

  if (ticket.status === "expired") {
    return (
      <Frame title="This ticket is not valid any more">
        <Ticket ticket={ticket} isUsed>
          <p className="text-sm text-stone-600">It is an old ticket.</p>
        </Ticket>
      </Frame>
    );
  }

  if (ticket.visitMode === "approve") {
    return (
      <Frame title="Ask the shop for your item" note="This ticket stays in My cards until you get your item.">
        <Ticket ticket={ticket}>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <Icon name="clock" className="h-8 w-8" />
          </span>
          <p className="mt-4 text-sm text-stone-600">
            The shop sees your name in its list. It gives you the item and completes the ticket.
          </p>
        </Ticket>
      </Frame>
    );
  }

  const isTap = ticket.redeemMode === "tap";
  return (
    <Frame
      title={isTap ? "Show this screen to the shop" : "Show this QR to the shop"}
      note="This ticket stays in My cards until you get your item."
    >
      <Ticket ticket={ticket}>
        {isTap ? (
          <TapTicket ticket={ticket} onChange={onChange} />
        ) : (
          <>
            {/* White all around the code: it is needed for scanning. */}
            <QRCodeSVG
              value={`${window.location.origin}/owner/free/${ticket.id}`}
              title="QR code for the shop to scan"
              className="h-52 w-52 short:h-44 short:w-44"
            />
            <p className="mt-4 text-sm text-stone-600">The shop scans it and gives you the item.</p>
          </>
        )}
      </Ticket>
    </Frame>
  );
}

/** The dark screen around the ticket. */
function Frame({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <main className="fixed inset-0 overflow-auto bg-[#12100f] bg-[radial-gradient(ellipse_75%_45%_at_100%_8%,#3b2417_0%,transparent_100%),radial-gradient(ellipse_75%_45%_at_0%_95%,#38210f_0%,transparent_100%)]">
      <div className="mx-auto flex min-h-full w-full max-w-sm flex-col justify-center gap-4 px-5 py-4 short:gap-2.5 short:py-3">
        <h1 role="status" className="text-center text-lg font-bold text-balance text-white">
          {title}
        </h1>
        {children}
        {note && <p className="text-center text-[13px] text-balance text-stone-300">{note}</p>}
        <Link
          href="/c"
          className="inline-flex min-h-11 items-center justify-center self-center px-4 text-sm font-semibold text-[#f3dcc6] underline underline-offset-4"
        >
          Back to my cards
        </Link>
      </div>
    </main>
  );
}

interface TicketProps {
  ticket: Redemption;
  isUsed?: boolean;
  /** The part under the tear line. */
  children: ReactNode;
}

function Ticket({ ticket, isUsed = false, children }: TicketProps) {
  const { shopName, rewardText, customerName } = ticket;
  return (
    <article className="animate-rise overflow-hidden rounded-[2rem] bg-white text-center text-stone-900 shadow-[0_24px_50px_-18px_rgba(0,0,0,0.7)]">
      <div className="px-5 pt-6 pb-5 short:pt-4 short:pb-3.5">
        <p className="text-sm font-medium break-words text-stone-500">{shopName}</p>
        <h2 className="mt-1 font-extrabold tracking-tight text-balance break-words">
          <span
            className={`block leading-tight ${isUsed ? "text-stone-500 line-through" : ""} ${rewardText.length > 24 ? "text-2xl" : "text-4xl short:text-3xl"}`}
          >
            {rewardText}
          </span>
          {!isUsed && (
            <span className="mt-2 inline-block rounded-full bg-[#fde047] px-6 py-1 text-2xl font-black tracking-wide text-green-900 short:text-xl">
              FREE 🎁
            </span>
          )}
        </h2>
        <p className="mt-2.5 text-stone-600">
          For <strong className="break-words text-stone-900">{customerName}</strong>
        </p>
      </div>

      {/* The tear line of a ticket. */}
      <div aria-hidden className="relative border-t-2 border-dashed border-stone-200">
        <span className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-[#15110f]" />
        <span className="absolute -top-3 -right-3 h-6 w-6 rounded-full bg-[#15110f]" />
      </div>

      <div className="flex flex-col items-center px-5 pt-5 pb-6 short:pt-4 short:pb-4">{children}</div>
    </article>
  );
}

/** The clock moves, so a screenshot is easy to see. The shop taps the button. */
function TapTicket({ ticket, onChange }: ScreenProps) {
  const [clockOffset] = useState(() => Date.parse(ticket.serverTime) - Date.now());
  const now = useNow() + clockOffset;
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function give() {
    setBusy(true);
    try {
      onChange(await giveRedemption(ticket.id));
    } catch (err) {
      showError(err);
      setBusy(false);
      setIsAsking(false);
    }
  }

  return (
    <>
      <RoundClock now={now} />
      <button
        type="button"
        onClick={() => setIsAsking(true)}
        className="mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#2d2521] px-4 text-[15px] font-semibold text-white transition-all hover:bg-[#1a1512] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand short:mt-3"
      >
        <Icon name="check" className="h-5 w-5" />
        Item given
      </button>
      <p className="mt-2 text-[13px] text-stone-600">Only the shop taps this button.</p>

      <ConfirmDialog
        isOpen={isAsking}
        title="Give this free item now?"
        confirmLabel="Yes, given"
        confirmVariant="dark"
        busy={busy}
        onConfirm={give}
        onClose={() => setIsAsking(false)}
      >
        Only for the shop. After this the ticket does not work again. Customer: tap Cancel, and let the shop do this.
      </ConfirmDialog>
    </>
  );
}
