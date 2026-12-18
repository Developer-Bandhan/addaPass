import { BackButton } from "@/components/ui/back-button";
import type { ReactNode } from "react";

/** The title of an owner page, with a round back button on its left. */
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 print:hidden">
      <div className="flex min-w-0 items-center gap-2.5">
        <BackButton href="/owner" label="Back to Dashboard" />
        <h1 className="truncate text-xl font-bold tracking-tight text-stone-900">{title}</h1>
      </div>
      {children}
    </div>
  );
}
