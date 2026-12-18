import { redirect } from "next/navigation";

/**
 * Not used now: the free item is taken only from the page that opens after scanning the counter
 * QR with the phone's camera (redeem-now.tsx). Old links go to the cards page.
 *
 * The page with a camera inside is kept in components/customer/redeem-page.tsx. To use it again,
 * show this here, and link to it from stamp-card.tsx:
 *
 *   <CustomerShell>
 *     <Suspense fallback={<p>Please wait…</p>}>
 *       <RedeemPage />
 *     </Suspense>
 *   </CustomerShell>
 */
export default function RedeemRoute() {
  redirect("/c");
}
