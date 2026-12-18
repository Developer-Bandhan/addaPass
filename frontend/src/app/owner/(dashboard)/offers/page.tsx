import { SendOffer } from "@/components/owner/send-offer";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerOffersPage() {
  return <SendOffer />;
}
