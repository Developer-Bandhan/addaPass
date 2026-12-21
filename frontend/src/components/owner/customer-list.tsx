"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
// import { Icon } from "@/components/ui/icon"; // for the Export section, off for now
import { LoadFailed } from "@/components/ui/load-failed";
import { Reveal } from "@/components/ui/motion";
import { errorMessage } from "@/lib/api";
import {
  // exportUrl, // for the Export section, off for now
  getCustomers,
  type CustomerPage,
  type CustomerQuery,
} from "@/lib/owner-api";
import { PageHeader } from "./page-header";
import { CustomerRow } from "./customer-row";
import { CustomerSearch, FILTER_LABELS } from "./customer-search";
import { useOwner } from "./owner-context";

const TYPING_PAUSE_MS = 300;

export function CustomerList() {
  const { shop } = useOwner();
  const [query, setQuery] = useState<CustomerQuery>({
    search: "",
    filter: "all",
    sort: "recent",
    page: 1,
  });
  const [result, setResult] = useState<CustomerPage | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () =>
        getCustomers(shop.id, query).then(
          (found) => {
            if (!active) return;
            setResult(found);
            setError("");
          },
          (err) => active && setError(errorMessage(err)),
        ),
      query.search ? TYPING_PAUSE_MS : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [shop.id, query, attempt]);

  const showCount = (id: string, count: number) =>
    setResult(
      (old) =>
        old && { ...old, customers: old.customers.map((c) => (c.id === id ? { ...c, count } : c)) },
    );

  const goTo = (page: number) => {
    setQuery({ ...query, page });
    window.scrollTo(0, 0);
  };

  const { page, filter } = query;
  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;
  const isNarrowed = query.search.trim() !== "" || filter !== "all";

  return (
    <div className="stagger space-y-5">
      <PageHeader title="Customers">
          {result && !error && (
            <p
              role="status"
              className="rounded-full border border-stone-200/90 bg-white px-3 py-1 text-xs font-semibold tabular-nums text-stone-700 shadow-2xs"
            >
              {isNarrowed ? "Found" : "Total"}: {result.total}
            </p>
          )}
      </PageHeader>

      <CustomerSearch
        query={query}
        onChange={(change) => setQuery({ ...query, ...change, page: 1 })}
      />

      <div className="space-y-3.5">
        <Reveal isOpen={filter !== "all"} gap={14}>
          <div className="flex items-center justify-between gap-3 px-0.5 text-xs text-stone-600">
            <span>
              Filter: <strong className="font-semibold text-stone-900">{FILTER_LABELS[filter]}</strong>
            </span>
            <button
              type="button"
              onClick={() => setQuery({ ...query, filter: "all", page: 1 })}
              className="cursor-pointer font-semibold text-brand hover:underline"
            >
              Reset
            </button>
          </div>
        </Reveal>

        {!result && !error && (
          <div className="space-y-3 animate-pulse" aria-label="Loading customers">
            <div className="h-36 rounded-2xl border border-stone-200/70 bg-white/80" />
            <div className="h-36 rounded-2xl border border-stone-200/70 bg-white/80" />
          </div>
        )}

        {error && (
          <LoadFailed
            message={error}
            onRetry={() => {
              setError("");
              setAttempt(attempt + 1);
            }}
          />
        )}

        {result && !error && result.total === 0 && (
          <p className="rounded-2xl border animate-rise border-dashed border-stone-300 bg-white/60 px-5 py-8 text-center text-sm text-stone-600">
            {isNarrowed
              ? "No customer found."
              : "No customers yet. They appear here after their first scan."}
          </p>
        )}

        {result && !error && result.customers.length > 0 && (
          <ul className="stagger space-y-3">
            {result.customers.map((customer) => (
              <CustomerRow key={customer.id} customer={customer} onCount={showCount} />
            ))}
          </ul>
        )}

        {pages > 1 && !error && (
          <nav aria-label="Pages" className="flex items-center justify-between gap-3 pt-1">
            <Button variant="secondary" disabled={page <= 1} onClick={() => goTo(page - 1)}>
              Previous
            </Button>
            <span className="text-xs font-medium tabular-nums text-stone-600">
              Page {page} of {pages}
            </span>
            <Button variant="secondary" disabled={page >= pages} onClick={() => goTo(page + 1)}>
              Next
            </Button>
          </nav>
        )}
      </div>

      {/* CSV download is off for now (user decision, 2026-12-21), and the server route too
          (backend dashboard.routes.ts). Remove this comment to show the Export section again.
      <section className="space-y-2.5 pt-2">
        <h2 className="px-0.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
          Export
        </h2>
        <a
          href={exportUrl(shop.id, "csv")}
          download
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-2xs transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Icon name="sheet" className="h-5 w-5" />
            </span>
            <div>
              <span className="block text-sm font-semibold text-stone-900">Excel file (CSV)</span>
              <span className="block text-xs text-stone-500">Download all customer records</span>
            </div>
          </div>
          <Icon name="download" className="h-4.5 w-4.5 shrink-0 text-stone-400" />
        </a>
        Hidden for now (owner decision): the vCard button.
        <a
          href={exportUrl(shop.id, "vcf")}
          download
          className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3.5 shadow-2xs transition-colors hover:bg-stone-50"
        >
          ...
        </a>
      </section>
      */}
    </div>
  );
}
