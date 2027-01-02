import type { Metadata } from "next";
import { Suspense } from "react";
import { StaffSetup } from "@/components/counter/staff-setup";

export const metadata: Metadata = { title: "Staff phone – AddaPass" };

export default function StaffSetupPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-6">
      <Suspense fallback={<p className="text-sm font-semibold text-stone-800">Please wait…</p>}>
        <StaffSetup />
      </Suspense>
    </main>
  );
}
