import type { Metadata } from "next";
import { Suspense } from "react";
import { ScannedTicket } from "@/components/owner/scanned-ticket";

export const metadata: Metadata = { title: "Free item – AddaPass" };

// Shown only after the owner login is checked, like the other dashboard pages.
export const instant = false;

/** Opened by the QR on a customer's ticket. */
export default function ScannedTicketPage() {
  return (
    <Suspense fallback={<p className="text-stone-600">Please wait…</p>}>
      <ScannedTicket />
    </Suspense>
  );
}
