"use client";

import Link from "next/link";
import { ShopLogo } from "@/components/shop-logo";
import { usesMode } from "@/lib/owner-api";
import { visitsText } from "@/lib/rewards";
import { formatVisitGap } from "@/lib/time";
import { FeedbackBox } from "@/components/feedback/feedback-box";
import { InstallApp } from "./install-app";
import { OpenCounter } from "./open-counter";
import { useOwner } from "./owner-context";
import { needsPayment, PlanNotice, PlanRow } from "./plan-notice";
import { RequestsLinks } from "./requests-links";
import { TodayNumbers } from "./today-numbers";

export function DashboardHome() {
  const { owner, shop } = useOwner();

  return (
    <div className="stagger space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ShopLogo name={shop.name} url={shop.logoUrl} className="h-11 w-11 rounded-full" />
          <div className="min-w-0">
            <span className="block text-xs text-stone-500">Hello,</span>
            <p className="truncate text-sm font-semibold text-stone-900">{owner.name}</p>
          </div>
        </div>

        <Link
          href="/owner/customers"
          aria-label="Search customers"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 shadow-2xs transition-colors hover:bg-stone-50 hover:text-stone-900"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
            <circle cx="9" cy="9" r="5.25" />
            <path strokeLinecap="round" d="m13 13 3.5 3.5" />
          </svg>
        </Link>
      </div>

      {needsPayment(shop.plan) && <PlanNotice plan={shop.plan} />}

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#261b16] via-[#1c1613] to-[#14100e] p-5 text-white shadow-[0_16px_36px_-14px_rgba(28,25,23,0.55)]">
        <div
          className="pointer-events-none absolute -top-16 -right-12 h-48 w-48 rounded-full bg-brand/30 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              <ShopLogo
                name={shop.name}
                url={shop.logoUrl}
                className="h-11 w-11 rounded-xl ring-1 ring-white/15"
              />
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-white">
                  {shop.name}
                </h1>
                <p className="truncate text-xs text-stone-400">
                  {shop.plan.status === "stopped" ? "Visits are paused" : "Active loyalty card"}
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-stone-100">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                Free: {shop.rewardText}
              </span>
              <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/8 px-2.5 py-1 text-[11px] font-medium tabular-nums text-stone-300">
                {visitsText(shop)}
              </span>
              <span className="inline-flex items-center rounded-lg border border-white/10 bg-white/8 px-2.5 py-1 text-[11px] font-medium text-stone-300">
                {formatVisitGap(shop.visitGapMinutes)} gap
              </span>
            </div>
          </div>

          <div
            className="hidden shrink-0 rounded-2xl border border-white/10 bg-white/6 p-3 sm:block"
            aria-hidden="true"
          >
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 6 }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-4 w-4 items-center justify-center rounded-full ${i < 4 ? "bg-brand text-white" : "border border-white/25 bg-white/5"
                    }`}
                >
                  {i < 4 && (
                    <svg viewBox="0 0 12 12" fill="currentColor" className="h-2.5 w-2.5">
                      <path d="M9.7 3.3a.75.75 0 0 1 0 1.06l-4.2 4.2a.75.75 0 0 1-1.06 0L2.3 6.42a.75.75 0 1 1 1.06-1.06l1.6 1.6 3.68-3.66a.75.75 0 0 1 1.06 0Z" />
                    </svg>
                  )}
                </span>
              ))}
            </div>
          </div>
        </div>

        {usesMode(shop, "counter") && <OpenCounter />}
        <RequestsLinks />
      </section>

      <TodayNumbers />

      <InstallApp />

      <section className="space-y-2.5">
        <h2 className="px-0.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
          Manage shop
        </h2>

        <nav aria-label="Shop tools" className="grid grid-cols-2 items-stretch gap-3">
          <div className="flex h-full flex-col gap-3">
            <Link
              href="/owner/customers"
              className="group flex flex-col justify-between rounded-2xl border border-[#c4cef9] bg-gradient-to-br from-[#e8ecff] to-[#d7dfff] p-4 shadow-2xs transition-all hover:brightness-[0.98] active:scale-[0.99]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex -space-x-1.5" aria-hidden="true">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-semibold text-white ring-2 ring-[#e4e9ff]">
                    A
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-600 text-[11px] font-semibold text-white ring-2 ring-[#e4e9ff]">
                    R
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-stone-700 text-[11px] font-semibold text-white ring-2 ring-[#e4e9ff]">
                    +
                  </span>
                </div>
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-indigo-500/80 transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="mt-3">
                <span className="block text-sm font-semibold text-stone-900">Customers</span>
                <span className="mt-0.5 block text-xs text-stone-600">List & visit adjust</span>
              </div>
            </Link>

            <Link
              href="/owner/poster"
              className="group flex flex-1 items-center justify-between gap-2.5 rounded-2xl border border-[#eab4a0] bg-gradient-to-br from-[#fadcd1] to-[#f4c6b5] p-4 shadow-2xs transition-all hover:brightness-[0.98] active:scale-[0.99]"
            >
              <div className="min-w-0">
                <span className="block text-sm font-semibold text-stone-900">Wall poster</span>
                <span className="mt-0.5 block text-xs text-stone-700">Print your offer</span>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-brand shadow-2xs">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true">
                  <rect x="4" y="2.75" width="12" height="14.5" rx="1.75" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="m10 5.75 1 2 2.2.3-1.6 1.55.4 2.2-2-1.05-2 1.05.4-2.2L6.8 8.05 9 7.75l1-2ZM7.5 14.5h5" />
                </svg>
              </span>
            </Link>

            <div className="flex items-center gap-2.5 rounded-2xl border border-stone-200/90 bg-white px-3.5 py-3 shadow-2xs">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-600">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-4 w-4" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3.5 5.25A1.75 1.75 0 0 1 5.25 3.5h1.8c.72 0 1.35.48 1.54 1.18l.55 2a1.6 1.6 0 0 1-.42 1.56l-.8.8a10.5 10.5 0 0 0 3.04 3.04l.8-.8a1.6 1.6 0 0 1 1.56-.42l2 .55c.7.19 1.18.82 1.18 1.54v1.8a1.75 1.75 0 0 1-1.75 1.75h-.75C7.95 16.5 3.5 12.05 3.5 6.5V5.25Z"
                  />
                </svg>
              </span>
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold tabular-nums text-stone-900">
                  +91 {shop.phone}
                </span>
                <span className="block text-[11px] text-stone-500">Shop number</span>
              </div>
            </div>
          </div>

          <div className="flex h-full flex-col gap-3">
            <Link
              href="/owner/offers"
              className="group flex items-center justify-between gap-2 rounded-2xl border border-[#f2d384] bg-gradient-to-br from-[#fff1cc] to-[#ffe4a3] p-4 shadow-2xs transition-all hover:brightness-[0.98] active:scale-[0.99]"
            >
              <div className="min-w-0">
                <span className="block text-sm font-semibold text-stone-900">Send offer</span>
                <span className="mt-0.5 block text-xs text-stone-700">Push alert to users</span>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 text-amber-600 shadow-2xs">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10 3.5a4.5 4.5 0 0 0-4.5 4.5c0 3-1.25 4.25-1.75 4.75h12.5c-.5-.5-1.75-1.75-1.75-4.75A4.5 4.5 0 0 0 10 3.5Z"
                  />
                  <path strokeLinecap="round" d="M8.5 15.5a1.5 1.5 0 0 0 3 0" />
                </svg>
              </span>
            </Link>

            <Link
              href="/owner/settings"
              className="group relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border border-[#e3b2f5] bg-gradient-to-br from-[#f8e3ff] to-[#efc7ff] p-4 shadow-2xs transition-all hover:brightness-[0.98] active:scale-[0.99]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/85 text-purple-700 shadow-2xs">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.65" className="h-5.5 w-5.5" aria-hidden="true">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3.5 8.5 5 4h10l1.5 4.5a2 2 0 0 1-2 2 2 2 0 0 1-2-2 2 2 0 0 1-2.5 0 2 2 0 0 1-2.5 0 2 2 0 0 1-2 2 2 2 0 0 1-2-2Z"
                    />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5v5.75h11V10.5" />
                  </svg>
                </span>
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-purple-600/70 transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>

              <div className="mt-4">
                <span className="block text-sm font-semibold text-stone-900">Edit shop</span>
                <span className="mt-0.5 block text-xs text-stone-700">Logo, reward & QR</span>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-white/75 px-2 py-0.5 text-[10px] font-medium text-stone-700">
                    Counter devices
                  </span>
                  <span className="rounded-md bg-white/75 px-2 py-0.5 text-[10px] font-medium text-stone-700">
                    QR secret
                  </span>
                </div>
              </div>
            </Link>
          </div>
        </nav>
      </section>

      <FeedbackBox from="owner" />

      {!needsPayment(shop.plan) && <PlanRow plan={shop.plan} />}
    </div>
  );
}
