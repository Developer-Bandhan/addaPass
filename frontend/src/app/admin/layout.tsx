import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin – AddaPass",
  robots: { index: false, follow: false },
};

// Who may open these pages is decided in src/proxy.ts and by the backend.
export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}
