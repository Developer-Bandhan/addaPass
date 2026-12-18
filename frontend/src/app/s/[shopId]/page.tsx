import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/customer/customer-shell";
import { PosterPage } from "@/components/customer/poster-page";

export const metadata: Metadata = { title: "Loyalty card – AddaPass" };

export default function ShopPage() {
  return (
    <CustomerShell>
      {/* The shop in the URL is known only when the page is opened. */}
      <Suspense fallback={<p className="text-zinc-600">Please wait…</p>}>
        <PosterPage />
      </Suspense>
    </CustomerShell>
  );
}
