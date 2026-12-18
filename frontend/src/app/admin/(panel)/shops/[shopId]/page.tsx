import { Suspense } from "react";
import { ShopDetails } from "@/components/admin/shop-details";
import { Loading } from "@/components/admin/parts";

export default function AdminShopPage() {
  return (
    <Suspense fallback={<Loading heights={["h-16", "h-44", "h-64"]} />}>
      <ShopDetails />
    </Suspense>
  );
}
