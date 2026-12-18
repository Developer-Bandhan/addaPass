"use client";

import Link from "next/link";
import { BrandMark } from "@/components/ui/brand-mark";
import { showError } from "@/lib/notify";
import { logout } from "@/lib/owner-api";

export function OwnerHeader() {
  async function onLogout() {
    try {
      await logout();
      // A full page load also clears the shop's data from memory.
      window.location.replace("/owner/login");
    } catch (err) {
      showError(err);
    }
  }

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/95 backdrop-blur-xs print:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between px-5 py-3">
        <Link href="/owner" className="rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <BrandMark />
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 shadow-2xs transition-colors hover:bg-stone-50 hover:text-stone-900"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12.5 5.5V4.75A1.75 1.75 0 0 0 10.75 3h-5A1.75 1.75 0 0 0 4 4.75v10.5C4 16.216 4.784 17 5.75 17h5a1.75 1.75 0 0 0 1.75-1.75v-.75M9.5 10h7m0 0-2.25-2.25M16.5 10l-2.25 2.25"
            />
          </svg>
          Log out
        </button>
      </div>
    </header>
  );
}
