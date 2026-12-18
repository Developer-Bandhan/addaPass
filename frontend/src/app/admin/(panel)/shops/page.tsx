import { Suspense } from "react";
import { Loading } from "@/components/admin/parts";
import { Shops } from "@/components/admin/shops";

export default function AdminShopsPage() {
  return (
    <Suspense fallback={<Loading heights={["h-24", "h-96"]} />}>
      <Shops />
    </Suspense>
  );
}
