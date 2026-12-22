import { ReportsPage } from "@/components/owner/reports-page";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerReportsPage() {
  return <ReportsPage />;
}
