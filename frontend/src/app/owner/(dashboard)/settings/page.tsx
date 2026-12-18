import { ShopSettings } from "@/components/owner/shop-settings";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerSettingsPage() {
  return <ShopSettings />;
}
