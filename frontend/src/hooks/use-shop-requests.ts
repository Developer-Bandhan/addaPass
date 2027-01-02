import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/api";
import { ALL_BRANCHES, getShopTickets, getVisitRequests, type ShopTicket, type VisitRequest } from "@/lib/owner-api";

export interface ShopRequests {
  visits: VisitRequest[];
  tickets: ShopTicket[];
}

/**
 * The free items for the Requests list. In a branch with the changing QR the item is given with the
 * ticket on the customer's phone, so next to a branch with the printed QR it is not listed.
 */
export const listedTickets = (tickets: ShopTicket[], hasPrintedQr: boolean) =>
  hasPrintedQr ? tickets.filter((ticket) => ticket.visitMode === "approve") : tickets;

/** Visits to accept and free items to give. Asks again every few seconds while the page is open. */
export function useShopRequests(shopId: string, everyMs: number, branchId = ALL_BRANCHES) {
  const [data, setData] = useState<ShopRequests | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () => Promise.all([getVisitRequests(shopId, branchId), getShopTickets(shopId, branchId)]),
    [shopId, branchId],
  );

  const show = useCallback(([visits, tickets]: [VisitRequest[], ShopTicket[]]) => {
    setData({ visits, tickets });
    setError("");
  }, []);

  useEffect(() => {
    let active = true;
    const run = () =>
      load().then(
        (next) => active && show(next),
        (err) => active && setError(errorMessage(err)),
      );
    run();
    const timer = setInterval(() => !document.hidden && run(), everyMs);
    const onVisible = () => !document.hidden && run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load, show, everyMs]);

  const reload = useCallback(
    () => load().then(show, (err) => setError(errorMessage(err))),
    [load, show],
  );

  return { data, error, reload };
}
