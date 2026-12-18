"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { LoadFailed } from "@/components/ui/load-failed";
import { SearchField } from "@/components/ui/search-field";
import { useAdminData } from "@/hooks/use-admin-data";
import type { BillingSummary } from "@/lib/admin-api";
import { formatRupees } from "@/lib/money";
import { Loading, PageTitle, StatGrid } from "./parts";
import { PaymentList } from "./payment-list";

export function Payments() {
  const { data, error, retry } = useAdminData<BillingSummary>("/billing/summary");
  const [search, setSearch] = useState("");

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Payments">
        <Link href="/admin/payments/setup" className={`${buttonClass("dark")} px-3.5! text-[13px]!`}>
          Prices and offers
        </Link>
      </PageTitle>
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-24"]} />}
      {data && !error && (
        <StatGrid
          stats={[
            {
              label: "This month",
              value: formatRupees(data.thisMonth),
              note: `${formatRupees(data.total)} in total`,
            },
            { label: "Paid shops", value: data.statuses.active, href: "/admin/shops?filter=paid" },
            { label: "Free trial", value: data.statuses.trial, href: "/admin/shops?filter=trial" },
            {
              label: "Payment due",
              value: data.statuses.due,
              note: `${data.statuses.stopped} stopped`,
              href: "/admin/shops?filter=due",
            },
          ]}
        />
      )}
      <SearchField label="Search shop, owner or mobile number" value={search} onChange={setSearch} />
      {/* Starts at page 1 again for another search. */}
      <PaymentList key={search} search={search} onChanged={retry} />
    </div>
  );
}
