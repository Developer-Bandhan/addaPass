"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, errorMessage } from "@/lib/api";
import { getStaffRequests, type StaffRequestsData } from "@/lib/staff-api";

const CHECK_MS = 4000;

/** What waits in the branch of this staff phone. Asks again every few seconds while the page is open. */
export function useStaffRequests(onOff: () => void) {
  const [data, setData] = useState<StaffRequestsData | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(
    () =>
      getStaffRequests().then(
        (next) => {
          setData(next);
          setError("");
        },
        (err) => {
          if (err instanceof ApiError && err.status === 401) return onOff();
          setError(errorMessage(err));
        },
      ),
    [onOff],
  );

  useEffect(() => {
    reload();
    const timer = setInterval(() => !document.hidden && reload(), CHECK_MS);
    const onVisible = () => void (!document.hidden && reload());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  return { data, error, reload };
}
