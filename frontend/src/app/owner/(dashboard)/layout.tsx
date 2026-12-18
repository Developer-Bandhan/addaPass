import type { Metadata } from "next";
import type { ReactNode } from "react";
import { OwnerGate } from "@/components/owner/owner-context";
import { OwnerHeader } from "@/components/owner/owner-header";

export const metadata: Metadata = { title: "My shop – AddaPass" };

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background print:bg-white">
      <OwnerHeader />
      <main className="mx-auto w-full max-w-lg flex-1 px-5 pt-5 pb-8 sm:py-7 print:max-w-none print:p-0">
        <OwnerGate>{children}</OwnerGate>
      </main>
    </div>
  );
}
