"use client";

import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { BackButton } from "@/components/ui/back-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import type { AdminShopDetails, ShopDetailsData } from "@/lib/admin-api";
import { formatPhone } from "@/lib/phone";
import { formatDays } from "@/lib/rewards";
import { formatFullDate, formatVisitGap } from "@/lib/time";
import { ActivityList } from "./activity-list";
import { OwnerLogins } from "./owner-logins";
import { ContactLinks, Loading, Panel, StatGrid } from "./parts";
import { PaymentList } from "./payment-list";
import { ShopDelete } from "./shop-delete";
import { ShopMembers } from "./shop-members";
import { ShopOffers } from "./shop-offers";
import { ShopPlan } from "./shop-plan";
import { ShopSwitch } from "./shop-switch";
import { VisitsChart } from "./visits-chart";

export function ShopDetails() {
  const { shopId } = useParams<{ shopId: string }>();
  const { data, error, retry } = useAdminData<ShopDetailsData>(
    `/shops/${shopId}`,
  );
  const shop = data?.shop;
  /** Goes up when the plan changed, so the lists below load again. */
  const [changes, setChanges] = useState(0);
  const reload = () => {
    retry();
    setChanges((n) => n + 1);
  };

  return (
    <div className="space-y-3">
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Loading heights={["h-16", "h-44", "h-64"]} />}
      {shop && !error && (
        <div className="stagger space-y-4 lg:space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
            <div className="flex min-w-0 items-center gap-3">
              <BackButton href="/admin/shops" label="All shops" />
              <ShopLogo
                name={shop.name}
                url={shop.logoUrl}
                className="h-12 w-12"
              />
              <div className="min-w-0">
                <h1 className="text-xl font-bold tracking-tight break-words text-stone-900">
                  {shop.name}
                </h1>
                <p className="text-[13px] text-stone-500">
                  Since {formatFullDate(shop.createdAt)}
                  {shop.turnedOffAt !== null && (
                    <span className="font-semibold text-red-700">
                      {" "}
                      · Turned off
                    </span>
                  )}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ContactLinks phone={shop.ownerPhone} />
              {shop.turnedOffAt === null && (
                <ShopSwitch shop={shop} onChanged={reload} />
              )}
              <ShopDelete shop={shop} />
            </div>
          </div>
          {shop.turnedOffAt !== null && (
            <ShopSwitch shop={shop} onChanged={reload} />
          )}
          <ShopPlan shop={shop} onChanged={reload} />
          <ShopOffers
            key={`offers-${changes}`}
            shopId={shop.id}
            onChanged={reload}
          />
          <StatGrid
            stats={[
              { label: "Members", value: shop.members, href: "#members" },
              { label: "Visits", value: shop.visits },
              { label: "Free items given", value: shop.given },
              { label: "Unused tickets", value: shop.waiting },
              { label: "Free items ready", value: shop.ready },
              { label: "Offers sent", value: shop.offers },
              { label: "Counts changed", value: shop.countChanges },
              { label: "Counter phones", value: shop.counterPhones },
              { label: "Branches", value: shop.branches },
            ]}
          />
          <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
            <VisitsChart days={data.days} className="lg:col-span-2" />
            <Facts shop={shop} onChanged={reload} />
          </div>
          {/* Stops below the menu when the number of members is tapped. */}
          <div id="members" className="scroll-mt-28 md:scroll-mt-4">
            <ShopMembers shop={shop} />
          </div>
          <PaymentList
            key={`payments-${changes}`}
            shopId={shop.id}
            onChanged={reload}
          />
          <ActivityList
            key={`activity-${changes}`}
            title="Activity"
            shopId={shop.id}
          />
        </div>
      )}
    </div>
  );
}

const COUNTED_BY = {
  counter: "Changing QR on a screen",
  approve: "Printed QR, the shop accepts",
  both: "Changing or printed QR, it depends on the branch",
};

function Facts({
  shop,
  onChanged,
}: {
  shop: AdminShopDetails;
  onChanged: () => void;
}) {
  const map = shop.mapsUrl && (
    <a
      href={shop.mapsUrl}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2"
    >
      Open
    </a>
  );
  const facts: [string, ReactNode][] = [
    ["Owner", shop.ownerName],
    ["Owner number", formatPhone(shop.ownerPhone)],
    [
      "Owner logged in on",
      <OwnerLogins
        key="logins"
        shopId={shop.id}
        ownerName={shop.ownerName}
        count={shop.ownerLogins}
        onChanged={onChanged}
      />,
    ],
    ["Shop number", shop.phone ? formatPhone(shop.phone) : "Not given"],
    ["Free item", shop.rewardText],
    ["Visits needed", shop.visitsRequired],
    [
      "Smaller gifts",
      shop.extraRewards.length > 0
        ? [...shop.extraRewards]
            .sort((a, b) => a.visits - b.visits)
            .map((gift) => `${gift.text} at visit ${gift.visits}`)
            .join(", ")
        : "None",
    ],
    ["Time to finish the card", shop.rewardDays ? formatDays(shop.rewardDays) : "No limit"],
    ["Gap between visits", formatVisitGap(shop.visitGapMinutes)],
    ["Visits counted by", COUNTED_BY[shop.visitMode]],
    [
      "Free items given by",
      shop.visitMode === "approve" ? "The Requests list" : shop.redeemMode === "scan" ? "Scanning the ticket" : "Tapping a button",
    ],
    ["Map", map || "Not given"],
  ];
  return (
    <Panel title="Details">
      <dl className="px-4 pt-1 pb-3 text-[13px] sm:px-5">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-1.5">
            <dt className="shrink-0 text-stone-500">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words text-stone-900">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
