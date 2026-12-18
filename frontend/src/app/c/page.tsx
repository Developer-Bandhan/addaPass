import type { Metadata } from "next";
import { MyCards } from "@/components/customer/my-cards";

export const metadata: Metadata = { title: "My cards – AddaPass" };

export default function CardsPage() {
  return <MyCards />;
}
