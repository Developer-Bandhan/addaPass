"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { analyticsPage, isTrafficSource, type TrafficSource } from "@/lib/analytics";

const BROWSER_KEY = "addapass:analytics-browser";
const SOURCE_KEY = "addapass:analytics-source";

function getBrowserId(): string {
  const saved = localStorage.getItem(BROWSER_KEY);
  if (saved && /^[a-f0-9]{32}$/.test(saved)) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  localStorage.setItem(BROWSER_KEY, id);
  return id;
}

function getSource(): TrafficSource {
  const tag = new URLSearchParams(window.location.search).get("ref")?.toLowerCase() ?? null;
  if (isTrafficSource(tag) && tag !== "untagged") {
    sessionStorage.setItem(SOURCE_KEY, tag);
    return tag;
  }
  const saved = sessionStorage.getItem(SOURCE_KEY);
  return isTrafficSource(saved) ? saved : "untagged";
}

export function PageAnalytics() {
  const pathname = usePathname();
  const lastCounted = useRef<string | null>(null);

  useEffect(() => {
    const page = analyticsPage(pathname);
    if (!page) {
      lastCounted.current = null;
      return;
    }

    function countVisiblePage() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", countVisiblePage);
      if (lastCounted.current === pathname) return;
      lastCounted.current = pathname;

      try {
        void fetch("/api/analytics/view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ page, source: getSource(), browserId: getBrowserId() }),
          credentials: "omit",
          referrerPolicy: "no-referrer",
          keepalive: true,
        }).catch(() => {});
      } catch {
        // If the browser blocks local storage, browsing still works without analytics.
      }
    }

    document.addEventListener("visibilitychange", countVisiblePage);
    countVisiblePage();
    return () => document.removeEventListener("visibilitychange", countVisiblePage);
  }, [pathname]);

  return null;
}
