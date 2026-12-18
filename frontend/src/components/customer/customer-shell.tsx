import type { ReactNode } from "react";
import { BrandMark } from "@/components/ui/brand-mark";

interface Props {
  /** Shown on the right of the logo. */
  action?: ReactNode;
  children: ReactNode;
}

export function CustomerShell({ action, children }: Props) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-4">
      <div className="mb-4 flex min-h-9 items-center justify-between gap-4">
        <BrandMark />
        {action}
      </div>
      {children}
    </main>
  );
}
