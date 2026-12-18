import { Suspense } from "react";
import { CustomerDetails } from "@/components/admin/customer-details";
import { Loading } from "@/components/admin/parts";

export default function AdminCustomerPage() {
  return (
    <Suspense fallback={<Loading heights={["h-16", "h-44", "h-64"]} />}>
      <CustomerDetails />
    </Suspense>
  );
}
