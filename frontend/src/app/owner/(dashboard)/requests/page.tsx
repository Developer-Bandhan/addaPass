import { RequestsPage } from "@/components/owner/requests-page";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerRequestsPage() {
  return <RequestsPage />;
}
