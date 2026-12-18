import { PlanPage } from "@/components/owner/plan-page";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerPlanPage() {
  return <PlanPage />;
}
