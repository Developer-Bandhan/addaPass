"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadFailed } from "@/components/ui/load-failed";
import { useShopRequests } from "@/hooks/use-shop-requests";
import { beep } from "@/lib/beep";
import { showError, showSuccess } from "@/lib/notify";
import { answerVisit, giveFromList, type ShopTicket } from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";
import { PageHeader } from "./page-header";

const CHECK_MS = 4000;

/** Visits that wait for the shop, and free items it still has to give. */
export function RequestsPage() {
  const { shop } = useOwner();
  const { data, error, reload } = useShopRequests(shop.id, CHECK_MS);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [giving, setGiving] = useState<ShopTicket | null>(null);

  // A sound for each new entry, but not for those that were there when the page opened.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data) return;
    const ids = [...data.visits, ...data.tickets].map((entry) => entry.id);
    if (known.current && ids.some((id) => !known.current!.has(id))) beep();
    known.current = new Set(ids);
  }, [data]);

  async function run(id: string, action: () => Promise<string>) {
    setBusyId(id);
    try {
      const message = await action();
      setGiving(null); // messages appear behind an open dialog
      showSuccess(message);
    } catch (err) {
      setGiving(null);
      showError(err);
    }
    await reload(); // also after an error: another phone may have answered
    setBusyId(null);
  }

  const answer = (id: string, name: string, what: "accept" | "reject") =>
    run(id, async () => {
      const { status } = await answerVisit(shop.id, id, what);
      if (status === "accepted") return `Visit counted for ${name}.`;
      return what === "reject" ? "Visit rejected." : `${name} already has a visit for this time.`;
    });

  return (
    <div className="space-y-5">
      <PageHeader title="Requests" />
      {error && <LoadFailed message={error} onRetry={reload} />}
      {!data && !error && <p className="text-stone-600">Loading…</p>}
      {data && (
        <>
          <Group title="Visits to accept" count={data.visits.length} empty="No visits are waiting.">
            {data.visits.map(({ id, customerName, customerPhone, createdAt }) => (
              <Entry key={id} name={customerName} phone={customerPhone} detail={`Scanned ${formatDateTime(createdAt)}`}>
                <Button
                  variant="secondary"
                  disabled={busyId !== null}
                  onClick={() => answer(id, customerName, "reject")}
                  aria-label={`Reject the visit of ${customerName}`}
                >
                  Reject
                </Button>
                <Button
                  busy={busyId === id}
                  disabled={busyId !== null}
                  onClick={() => answer(id, customerName, "accept")}
                  aria-label={`Accept the visit of ${customerName}`}
                >
                  Accept
                </Button>
              </Entry>
            ))}
          </Group>

          <Group title="Free items to give" count={data.tickets.length} empty="No free items to give.">
            {data.tickets.map((ticket) => (
              <Entry
                key={ticket.id}
                name={ticket.customerName}
                phone={ticket.customerPhone}
                detail={`Redeemed ${formatDateTime(ticket.createdAt)}`}
                item={ticket.rewardText}
              >
                <Button
                  variant="dark"
                  disabled={busyId !== null}
                  onClick={() => setGiving(ticket)}
                  aria-label={`Complete: ${ticket.rewardText} for ${ticket.customerName}`}
                  className="col-span-2"
                >
                  Complete
                </Button>
              </Entry>
            ))}
          </Group>
        </>
      )}

      <ConfirmDialog
        isOpen={giving !== null}
        title={giving ? `${giving.rewardText} given to ${giving.customerName}?` : ""}
        confirmLabel="Yes, given"
        confirmVariant="dark"
        busy={busyId !== null}
        onConfirm={() =>
          giving &&
          run(giving.id, async () => {
            await giveFromList(shop.id, giving.id);
            return "Done. The ticket is used.";
          })
        }
        onClose={() => setGiving(null)}
      >
        After this the ticket does not work again.
      </ConfirmDialog>
    </div>
  );
}

function Group({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-2 px-0.5 text-sm font-bold text-stone-900">
        {title}
        {count > 0 && (
          <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold tabular-nums text-white">{count}</span>
        )}
      </h2>
      {count === 0 ? (
        <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-4 py-5 text-center text-sm text-stone-600">
          {empty}
        </p>
      ) : (
        <ul className="space-y-2.5">{children}</ul>
      )}
    </section>
  );
}

interface EntryProps {
  name: string;
  phone: string;
  detail: string;
  item?: string;
  /** The buttons */
  children: ReactNode;
}

function Entry({ name, phone, detail, item, children }: EntryProps) {
  return (
    <li className="animate-rise rounded-2xl border border-stone-200/90 bg-white p-4 shadow-2xs">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-semibold break-words text-stone-900">{name}</p>
        <p className="shrink-0 text-sm font-medium tabular-nums text-stone-600">
          <span className="sr-only">Mobile number ends with </span>
          <span aria-hidden="true">••• </span>
          {phone.slice(-4)}
        </p>
      </div>
      {item && <p className="mt-1 text-base font-bold break-words text-brand">{item} FREE</p>}
      <p className="mt-0.5 text-[13px] text-stone-600">{detail}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">{children}</div>
    </li>
  );
}
