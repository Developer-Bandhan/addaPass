import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/customer/customer-shell";
import { OfferPage } from "@/components/customer/offer-page";

export const metadata: Metadata = { title: "Offer – AddaPass" };

export default function OfferRoute() {
  return (
    <CustomerShell>
      <Suspense fallback={<p className="text-zinc-600">Please wait…</p>}>
        <OfferPage />
      </Suspense>
    </CustomerShell>
  );
}
