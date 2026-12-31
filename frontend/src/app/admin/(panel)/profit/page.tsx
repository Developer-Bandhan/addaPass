import { Suspense } from "react";
import { Loading } from "@/components/admin/parts";
import { ProfitReport } from "@/components/admin/profit-report";

/** Suspense: the page starts with today's date, which is not known when the app is built. */
export default function AdminProfitPage() {
  return (
    <Suspense fallback={<Loading heights={["h-40", "h-64"]} />}>
      <ProfitReport />
    </Suspense>
  );
}
