import { PrintedQr } from "@/components/owner/printed-qr";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerQrPage() {
  return <PrintedQr />;
}
