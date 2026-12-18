import type { Metadata } from "next";
import { Suspense } from "react";
import { FreeItemScreen } from "@/components/customer/free-item-screen";

export const metadata: Metadata = { title: "Free item – AddaPass" };

export default function FreeItemRoute() {
  return (
    <Suspense fallback={<p className="p-5 text-zinc-600">Please wait…</p>}>
      <FreeItemScreen />
    </Suspense>
  );
}
