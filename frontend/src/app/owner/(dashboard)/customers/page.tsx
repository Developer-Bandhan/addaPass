import { CustomerList } from "@/components/owner/customer-list";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerCustomersPage() {
  return <CustomerList />;
}
