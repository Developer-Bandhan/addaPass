"use client";

import { useParams } from "next/navigation";
import { ShopLogo } from "@/components/shop-logo";
import { BackButton } from "@/components/ui/back-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import type { AdminCard, CustomerDetailsData } from "@/lib/admin-api";
import { formatPhone } from "@/lib/phone";
import { formatFullDate } from "@/lib/time";
import { ActivityList } from "./activity-list";
import { DataList, Initial, type Column } from "./data-list";
import { ContactLinks, Empty, Loading, Panel, StatGrid } from "./parts";

const COLUMNS: Column<AdminCard>[] = [
  { label: "Card", value: (card) => `${card.count} of ${card.visitsRequired}` },
  { label: "Visits", value: (card) => card.totalVisits },
  { label: "Free items", value: (card) => card.totalRedeemed },
  {
    label: "Last visit",
    value: (card) => (card.lastVisitAt ? formatFullDate(card.lastVisitAt) : "None yet"),
    isWide: true,
  },
];

export function CustomerDetails() {
  const { customerId } = useParams<{ customerId: string }>();
  const { data, error, retry } = useAdminData<CustomerDetailsData>(`/customers/${customerId}`);
  const customer = data?.customer;

  return (
    <div className="space-y-3">
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-16", "h-24", "h-64"]} />}
      {customer && !error && (
        <div className="stagger space-y-4 lg:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 items-center gap-3">
              <BackButton href="/admin/customers" label="All customers" />
              <Initial name={customer.name} />
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight break-words text-stone-900">
                  {customer.name}
                </h1>
                <p className="text-[13px] tabular-nums text-stone-500">
                  {formatPhone(customer.phone)} · since {formatFullDate(customer.createdAt)}
                </p>
              </div>
            </div>
            <ContactLinks phone={customer.phone} />
          </div>
          <StatGrid
            stats={[
              { label: "Shops", value: customer.shops },
              { label: "Visits", value: customer.visits },
              { label: "Free items", value: customer.given },
              { label: "Notifications", value: customer.hasNotifications ? "On" : "Off" },
            ]}
          />
          <Panel title="Cards">
            {data.cards.length === 0 ? (
              <Empty>No cards yet.</Empty>
            ) : (
              <DataList
                label="Shop and free item"
                rows={data.cards}
                columns={COLUMNS}
                rowKey={(card) => card.shopId}
                href={(card) => `/admin/shops/${card.shopId}`}
                picture={(card) => (
                  <ShopLogo name={card.shopName} url={card.logoUrl} className="h-10 w-10" />
                )}
                name={(card) => card.shopName}
                detail={(card) => card.rewardText}
              />
            )}
          </Panel>
          <ActivityList title="Activity" customerId={customer.id} />
        </div>
      )}
    </div>
  );
}
