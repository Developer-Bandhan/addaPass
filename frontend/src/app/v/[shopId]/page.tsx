import type { Metadata } from "next";
import { Suspense } from "react";
import { CustomerShell } from "@/components/customer/customer-shell";
import { ScanPage } from "@/components/customer/scan-page";

export const metadata: Metadata = { title: "Your visit – AddaPass" };

export default function VisitPage() {
  return (
    <CustomerShell>
      {/* The shop in the URL is known only when the page is opened. */}
      <Suspense fallback={<p className="text-zinc-600">Please wait…</p>}>
        <ScanPage />
      </Suspense>
    </CustomerShell>
  );
}
