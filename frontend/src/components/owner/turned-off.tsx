"use client";

import { Icon } from "@/components/ui/icon";
import type { Shop } from "@/lib/owner-api";
import { logout } from "@/lib/owner-api";

/**
 * Shown in place of the whole owner app when the admin turned the shop off (user request, 2026-12-22).
 * It does not say why: the owner is asked to contact AddaPass.
 */
export function TurnedOff({ shop }: { shop: Shop }) {
  async function logOut() {
    try {
      await logout();
    } finally {
      window.location.replace("/owner/login");
    }
  }

  return (
    <section className="rounded-3xl border border-red-200 bg-white p-6 text-center shadow-2xs">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-700">
        <Icon name="lock" className="h-7 w-7" />
      </span>
      <h1 className="mt-4 text-xl font-bold tracking-tight text-stone-900">
        Your shop is turned off
      </h1>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-stone-600">
        AddaPass turned off{" "}
        <strong className="font-semibold text-stone-900">{shop.name}</strong>.
        Customers cannot scan or see it, and the counter QR does not open.
        Please contact AddaPass.
      </p>
      <div className="mt-6 flex flex-col gap-2.5">
        {shop.helpPhone && (
          <a
            href={`tel:+91${shop.helpPhone}`}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#2d2521] text-sm font-semibold text-white transition-colors hover:bg-[#1c1613] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <Icon name="phone" className="h-4.5 w-4.5" />
            Call AddaPass: +91 {shop.helpPhone}
          </a>
        )}
        <button
          type="button"
          onClick={logOut}
          className="min-h-11 cursor-pointer rounded-xl border border-stone-200 bg-white text-sm font-semibold text-stone-700 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-brand"
        >
          Log out
        </button>
      </div>
    </section>
  );
}
