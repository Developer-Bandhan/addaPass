"use client";

import Link from "next/link";
import { LoadFailed } from "@/components/ui/load-failed";
import { ShopLogo } from "@/components/shop-logo";
import { useAdminData } from "@/hooks/use-admin-data";
import type { OverviewData, ShopPage } from "@/lib/admin-api";
import { formatDate } from "@/lib/time";
import { ActivityList } from "./activity-list";
import { FeedbackLink } from "./feedback-page";
import { LoginCode } from "./login-code";
import { Empty, Loading, PageTitle, Panel, StatGrid } from "./parts";
import { VisitsChart } from "./visits-chart";

export function Overview() {
  const { data, error, retry } = useAdminData<OverviewData>("/overview");

  if (error) return <LoadFailed message={error} onRetry={retry} />;
  if (!data) return <Loading heights={["h-24", "h-64", "h-96"]} />;

  const { shops, customers, visits, given } = data.overview;
  const stat = (label: string, count: { total: number; today: number }, today: string, href: string) => ({
    label,
    href,
    value: count.total,
    note: `${count.today} ${today}`,
  });

  return (
    <div className="stagger space-y-4 lg:space-y-5">
      <PageTitle title="Overview" />
      <FeedbackLink />
      <LoginCode />
      <StatGrid
        stats={[
          stat("Shops", shops, "new today", "/admin/shops"),
          stat("Customers", customers, "new today", "/admin/customers"),
          stat("Visits", visits, "today", "/admin/activity"),
          stat("Free items given", given, "today", "/admin/customers?filter=free_item"),
        ]}
      />
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <VisitsChart days={data.days} className="lg:col-span-2" />
        <QuietShops />
      </div>
      <ActivityList title="Latest activity" />
    </div>
  );
}

const SHOWN = 4;

/** Shops that may have stopped using the app. */
function QuietShops() {
  const { data, error, retry } = useAdminData<ShopPage>("/shops?filter=quiet&sort=recent");
  return (
    <Panel
      title="No visit in 7 days"
      action={data && <span className="text-[13px] tabular-nums text-stone-500">{data.total}</span>}
    >
      {error && <LoadFailed message={error} onRetry={retry} />}
      {data && !error && data.total === 0 && <Empty>Every shop had a visit this week.</Empty>}
      {data && !error && (
        <ul className="pb-2">
          {data.shops.slice(0, SHOWN).map((shop) => (
            <li key={shop.id}>
              <Link
                href={`/admin/shops/${shop.id}`}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stone-900 sm:px-5"
              >
                <ShopLogo name={shop.name} url={shop.logoUrl} className="h-9 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-stone-900">{shop.name}</span>
                  <span className="block truncate text-xs text-stone-500">
                    {shop.lastVisitAt ? `Last visit ${formatDate(shop.lastVisitAt)}` : "No visits yet"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && data.total > SHOWN && (
        <p className="px-4 pb-4 text-xs text-stone-500 sm:px-5">
          And {data.total - SHOWN} more. Use the filter on the Shops page.
        </p>
      )}
    </Panel>
  );
}
