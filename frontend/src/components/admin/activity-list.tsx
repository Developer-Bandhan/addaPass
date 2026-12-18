"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { LoadFailed } from "@/components/ui/load-failed";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import {
  withQuery,
  type Activity,
  type ActivityPage,
  type ActivityType,
} from "@/lib/admin-api";
import { formatRupees } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { Empty, Pager, Panel } from "./parts";

const ICONS: Record<ActivityType, IconName> = {
  visit: "check",
  join: "people",
  free_item: "gift",
  offer: "bell",
  count_change: "edit",
  shop: "shop",
  payment: "rupee",
  admin: "edit",
};

type Filter = ActivityType | "all";

const FILTER_LABELS: Record<Filter, string> = {
  all: "Everything",
  visit: "Visits",
  join: "New members",
  free_item: "Free items",
  offer: "Offers",
  count_change: "Count changes",
  shop: "New shops",
  payment: "Payments",
  admin: "Your changes",
};

const NAME =
  "font-semibold text-stone-900 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-stone-900";

function sentence(item: Activity): ReactNode {
  const shop = (
    <Link href={`/admin/shops/${item.shopId}`} className={NAME}>
      {item.shopName}
    </Link>
  );
  const customer = item.customerId && (
    <Link href={`/admin/customers/${item.customerId}`} className={NAME}>
      {item.customerName}
    </Link>
  );
  switch (item.type) {
    case "visit":
      return <>{customer} visited {shop}</>;
    case "join":
      return <>{customer} joined {shop}</>;
    case "free_item":
      return item.isWaiting ? (
        <>{customer} has a free item waiting at {shop}</>
      ) : (
        <>{customer} got a free item from {shop}</>
      );
    case "offer":
      return (
        <>
          {shop} sent an offer to {item.amount} {item.amount === 1 ? "phone" : "phones"}: {item.text}
        </>
      );
    case "count_change":
      return (
        <>
          {shop} changed the count of {customer} by {item.amount === 1 ? "+1" : "−1"}: {item.text}
        </>
      );
    case "shop":
      return <>New shop: {shop}</>;
    case "payment":
      return <>{shop} paid {formatRupees(item.amount ?? 0)}</>;
    case "admin":
      return item.shopId ? <>{item.text} ({shop})</> : item.text;
  }
}

interface Props {
  title?: string;
  shopId?: string;
  customerId?: string;
}

/** Everything that happened, newest first: in all shops, in one shop, or with one customer. */
export function ActivityList({ title, shopId, customerId }: Props) {
  const [type, setType] = useState<Filter>("all");
  const [page, setPage] = useState(1);
  const { data, error, isLoading, retry } = useAdminData<ActivityPage>(
    withQuery("/activity", { shopId, customerId, type: type === "all" ? undefined : type, page }),
  );

  return (
    <Panel
      title={title ?? "Latest first"}
      action={
        <SelectPill
          icon="filter"
          label="Show"
          options={FILTER_LABELS}
          value={type}
          isChanged={type !== "all"}
          onChange={(next) => {
            setType(next);
            setPage(1);
          }}
        />
      }
    >
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Empty>Loading…</Empty>}
      {data && !error && data.items.length === 0 && <Empty>Nothing here yet.</Empty>}
      {data && !error && data.items.length > 0 && (
        <ul
          className={`mt-1 divide-y divide-stone-100 transition-opacity ${isLoading ? "opacity-50" : ""}`}
        >
          {data.items.map((item) => (
            <li key={`${item.type}-${item.id}`} className="flex gap-3 px-4 py-3 sm:px-5">
              <Icon
                name={ICONS[item.type]}
                className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${item.type === "free_item" ? "text-brand" : "text-stone-400"}`}
              />
              <div className="min-w-0 flex-1 sm:flex sm:justify-between sm:gap-4">
                <p className="min-w-0 text-sm break-words text-stone-600">{sentence(item)}</p>
                <time
                  dateTime={item.at}
                  className="mt-0.5 block shrink-0 text-xs tabular-nums text-stone-500 sm:mt-0 sm:leading-5"
                >
                  {formatDateTime(item.at)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && !error && <Pager page={page} list={data} onPage={setPage} />}
    </Panel>
  );
}
