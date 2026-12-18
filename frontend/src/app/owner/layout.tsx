import type { Metadata } from "next";
import type { ReactNode } from "react";
import { InstallListener } from "@/components/owner/install-listener";

// Owners install their own app, which opens on the shop dashboard, not on the customer cards.
export const metadata: Metadata = {
  manifest: "/owner.webmanifest",
  appleWebApp: { capable: true, title: "AddaPass Shop", statusBarStyle: "default" },
};

export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <InstallListener />
      {children}
    </>
  );
}
