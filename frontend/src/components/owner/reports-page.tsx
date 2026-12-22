"use client";

import { PageHeader } from "./page-header";
import { ShopNumbers } from "./shop-numbers";

/** The shop's numbers for any day or the last 7, 14 or 30 days. Opened from the menu. */
export function ReportsPage() {
  return (
    <div className="stagger space-y-5">
      <PageHeader title="Reports" />
      <ShopNumbers />
    </div>
  );
}
