"use client";

import { useState } from "react";
import { FILTER_LABELS as OWNER_FILTERS } from "@/components/owner/customer-search";
import { LoadFailed } from "@/components/ui/load-failed";
import { SearchField } from "@/components/ui/search-field";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import { withQuery, type AdminShopDetails } from "@/lib/admin-api";
import type { CustomerPage, ShopCustomer } from "@/lib/owner-api";
import { formatPhone } from "@/lib/phone";
import { formatFullDate } from "@/lib/time";
import { DataList, Initial, type Column } from "./data-list";
import { Empty, Pager, Panel } from "./parts";

const FILTER_LABELS = { ...OWNER_FILTERS, free_item: "Got a free item" };

/** The customers of one shop. */
export function ShopMembers({ shop }: { shop: AdminShopDetails }) {
  const [query, setQuery] = useState({ search: "", filter: "all" as keyof typeof FILTER_LABELS, page: 1 });
  const { data, error, isLoading, retry } = useAdminData<CustomerPage>(
    withQuery(`/shops/${shop.id}/customers`, query),
  );
  const columns: Column<ShopCustomer>[] = [
    { label: "Card", value: (customer) => `${customer.count} of ${shop.visitsRequired}` },
    { label: "Visits", value: (customer) => customer.totalVisits },
    { label: "Free items", value: (customer) => customer.totalRedeemed },
    {
      label: "Last visit",
      value: (customer) =>
        customer.lastVisitAt ? formatFullDate(customer.lastVisitAt) : "None yet",
      isWide: true,
    },
  ];

  return (
    <Panel
      title="Members"
      action={
        <SelectPill
          icon="filter"
          label="Filter members"
          options={FILTER_LABELS}
          value={query.filter}
          isChanged={query.filter !== "all"}
          onChange={(filter) => setQuery({ ...query, filter, page: 1 })}
        />
      }
    >
      <div className="px-4 pt-2 pb-3 sm:px-5">
        <SearchField
          label="Search name or mobile number"
          value={query.search}
          onChange={(search) => setQuery({ ...query, search, page: 1 })}
        />
      </div>
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Empty>Loading…</Empty>}
      {data && !error && (
        <>
          {data.customers.length === 0 ? (
            <Empty>{shop.members === 0 ? "No members yet." : "No member found."}</Empty>
          ) : (
            <DataList
              label="Customer"
              rows={data.customers}
              columns={columns}
              rowKey={(customer) => customer.id}
              href={(customer) => `/admin/customers/${customer.id}`}
              picture={(customer) => <Initial name={customer.name} />}
              name={(customer) => customer.name}
              detail={(customer) => formatPhone(customer.phone)}
              isLoading={isLoading}
            />
          )}
          <Pager page={query.page} list={data} onPage={(page) => setQuery({ ...query, page })} />
        </>
      )}
    </Panel>
  );
}
