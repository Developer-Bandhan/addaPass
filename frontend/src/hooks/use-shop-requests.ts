import { useCallback, useEffect, useState } from "react";
import { errorMessage } from "@/lib/api";
import { getShopTickets, getVisitRequests, type ShopTicket, type VisitRequest } from "@/lib/owner-api";

export interface ShopRequests {
  visits: VisitRequest[];
  tickets: ShopTicket[];
}

/** Visits to accept and free items to give. Asks again every few seconds while the page is open. */
export function useShopRequests(shopId: string, everyMs: number) {
  const [data, setData] = useState<ShopRequests | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(
    () => Promise.all([getVisitRequests(shopId), getShopTickets(shopId)]),
    [shopId],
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
