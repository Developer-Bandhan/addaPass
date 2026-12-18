"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { LoadFailed } from "@/components/ui/load-failed";
import { SearchField } from "@/components/ui/search-field";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import { withQuery, type AdminCustomer, type AdminCustomerPage } from "@/lib/admin-api";
import { formatPhone } from "@/lib/phone";
import { formatFullDate } from "@/lib/time";
import { DataList, Initial, type Column } from "./data-list";
import { Empty, Loading, PageTitle, Pager, Panel, TotalFound } from "./parts";

const FILTER_LABELS = { all: "All customers", free_item: "Got a free item" };
type Filter = keyof typeof FILTER_LABELS;

const COLUMNS: Column<AdminCustomer>[] = [
  { label: "Shops", value: (customer) => customer.shops },
  { label: "Visits", value: (customer) => customer.visits },
  { label: "Free items", value: (customer) => customer.given },
  {
    label: "Last visit",
    value: (customer) => (customer.lastVisitAt ? formatFullDate(customer.lastVisitAt) : "None yet"),
    isWide: true,
  },
];

/** The customers of all shops. The number of free items on Overview opens it with ?filter=free_item. */
export function Customers() {
  const filter = useSearchParams().get("filter") === "free_item" ? "free_item" : "all";
  // Starts again when the address changes: Next.js keeps visited pages in memory.
  return <CustomerTable key={filter} firstFilter={filter} />;
}

function CustomerTable({ firstFilter }: { firstFilter: Filter }) {
  const [query, setQuery] = useState({ search: "", filter: firstFilter, page: 1 });
  const { data, error, isLoading, retry } = useAdminData<AdminCustomerPage>(
    withQuery("/customers", query),
  );

  return (
    <div className="stagger space-y-4">
      <PageTitle title="Customers">{data && !error && <TotalFound total={data.total} />}</PageTitle>

      <div className="grid gap-2.5 md:grid-cols-[minmax(0,1fr)_12rem] md:items-center">
        <SearchField
          label="Search name or mobile number"
          value={query.search}
          onChange={(search) => setQuery({ ...query, search, page: 1 })}
        />
        <SelectPill
          icon="filter"
          label="Filter customers"
          options={FILTER_LABELS}
          value={query.filter}
          isChanged={query.filter !== "all"}
          onChange={(filter) => setQuery({ ...query, filter, page: 1 })}
        />
      </div>

      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-96"]} />}
      {data && !error && (
        <Panel>
          {data.customers.length === 0 ? (
            <Empty>No customer found.</Empty>
          ) : (
            <DataList
              label="Customer"
              rows={data.customers}
              columns={COLUMNS}
              rowKey={(customer) => customer.id}
              href={(customer) => `/admin/customers/${customer.id}`}
              picture={(customer) => <Initial name={customer.name} />}
              name={(customer) => customer.name}
              detail={(customer) => formatPhone(customer.phone)}
              isLoading={isLoading}
            />
          )}
          <Pager page={query.page} list={data} onPage={(page) => setQuery({ ...query, page })} />
        </Panel>
      )}
    </div>
  );
}
