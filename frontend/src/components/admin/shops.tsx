"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { buttonClass } from "@/components/ui/button";
import { LoadFailed } from "@/components/ui/load-failed";
import { SearchField } from "@/components/ui/search-field";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import {
  PLAN_STATUS_LABELS,
  withQuery,
  type AdminShop,
  type ShopPage,
} from "@/lib/admin-api";
import { formatPhone } from "@/lib/phone";
import { formatFullDate } from "@/lib/time";
import { DataList, type Column } from "./data-list";
import { Empty, Loading, PageTitle, Pager, Panel, TotalFound } from "./parts";

const FILTER_LABELS = {
  all: "All shops",
  active: "Visits in 7 days",
  quiet: "No visit in 7 days",
  trial: "Free trial",
  paid: "Paid",
  due: "Payment due",
  stopped: "Stopped",
  off: "Turned off",
};
type Filter = keyof typeof FILTER_LABELS;
const isFilter = (value: string | null): value is Filter =>
  value !== null && value in FILTER_LABELS;

const SORT_LABELS = {
  newest: "Newest first",
  members: "Most members",
  visits: "Most visits",
  given: "Most free items",
  recent: "Last visit first",
  name: "Name A to Z",
};

const COLUMNS: Column<AdminShop>[] = [
  { label: "Members", value: (shop) => shop.members },
  { label: "Visits", value: (shop) => shop.visits },
  { label: "Free items", value: (shop) => shop.given },
  {
    label: "Last visit",
    value: (shop) =>
      shop.lastVisitAt ? formatFullDate(shop.lastVisitAt) : "None yet",
    isWide: true,
    isExtra: true,
  },
  {
    label: "Plan",
    value: (shop) =>
      shop.turnedOffAt ? (
        <span className="font-semibold text-red-700">Turned off</span>
      ) : (
        PLAN_STATUS_LABELS[shop.planStatus]
      ),
    isWide: true,
  },
];

/** Other pages open it with a filter, like ?filter=due. */
export function Shops() {
  const value = useSearchParams().get("filter");
  const filter = isFilter(value) ? value : "all";
  // Starts again when the address changes: Next.js keeps visited pages in memory.
  return <ShopTable key={filter} firstFilter={filter} />;
}

function ShopTable({ firstFilter }: { firstFilter: Filter }) {
  const [query, setQuery] = useState({
    search: "",
    filter: firstFilter,
    sort: "newest" as keyof typeof SORT_LABELS,
    page: 1,
  });
  const { data, error, isLoading, retry } = useAdminData<ShopPage>(
    withQuery("/shops", query),
  );
  const change = (part: Partial<typeof query>) =>
    setQuery({ ...query, page: 1, ...part });

  return (
    <div className="stagger space-y-4">
      <PageTitle title="Shops">
        <div className="flex items-center gap-3">
          {data && !error && <TotalFound total={data.total} />}
          <Link
            href="/admin/offer-limits"
            className={`${buttonClass("dark")} px-3.5! text-[13px]!`}
          >
            Offer limits
          </Link>
        </div>
      </PageTitle>

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
        <SearchField
          label="Search shop, owner or mobile number"
          value={query.search}
          onChange={(search) => change({ search })}
        />
        <div className="grid grid-cols-2 gap-2.5">
          <SelectPill
            icon="filter"
            label="Filter shops"
            options={FILTER_LABELS}
            value={query.filter}
            isChanged={query.filter !== "all"}
            onChange={(filter) => change({ filter })}
          />
          <SelectPill
            icon="sort"
            label="Sort shops"
            options={SORT_LABELS}
            value={query.sort}
            isChanged={query.sort !== "newest"}
            onChange={(sort) => change({ sort })}
          />
        </div>
      </div>

      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-96"]} />}
      {data && !error && (
        <Panel>
          {data.shops.length === 0 ? (
            <Empty>No shop found.</Empty>
          ) : (
            <DataList
              label="Shop and owner"
              rows={data.shops}
              columns={COLUMNS}
              rowKey={(shop) => shop.id}
              href={(shop) => `/admin/shops/${shop.id}`}
              picture={(shop) => (
                <ShopLogo
                  name={shop.name}
                  url={shop.logoUrl}
                  className="h-10 w-10"
                />
              )}
              name={(shop) => shop.name}
              detail={(shop) =>
                `${shop.ownerName} · ${formatPhone(shop.ownerPhone)}`
              }
              isLoading={isLoading}
            />
          )}
          <Pager
            page={query.page}
            list={data}
            onPage={(page) => change({ page })}
          />
        </Panel>
      )}
    </div>
  );
}
