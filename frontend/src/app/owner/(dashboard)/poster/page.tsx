import { Poster } from "@/components/owner/poster";

// OwnerGate shows "Loading…" until login is checked, so Next.js cannot validate this page.
export const instant = false;

export default function OwnerPosterPage() {
  return <Poster />;
}
