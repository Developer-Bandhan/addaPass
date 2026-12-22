import { AppSettings } from "@/components/owner/app-settings";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerAppSettingsPage() {
  return <AppSettings />;
}
