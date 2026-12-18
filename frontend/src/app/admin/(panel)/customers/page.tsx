import { Suspense } from "react";
import { Customers } from "@/components/admin/customers";
import { Loading } from "@/components/admin/parts";

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={<Loading heights={["h-24", "h-96"]} />}>
      <Customers />
    </Suspense>
  );
}
