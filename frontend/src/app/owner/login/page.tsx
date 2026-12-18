import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/owner/login-form";
import { BrandMark } from "@/components/ui/brand-mark";
import { SmoothHeight } from "@/components/ui/motion";

export const metadata: Metadata = { title: "Shop owner login – AddaPass" };

export default function OwnerLoginPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-5 pb-2 sm:px-6">
        <Link href="/" className="rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <BrandMark subtitle="Owner portal" />
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-200/60 hover:text-stone-900"
        >
          <svg
            viewBox="0 0 20 20"
            fill="currentColor"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M17 10a.75.75 0 0 1-.75.75H5.612l4.158 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.612 9.25H16.25A.75.75 0 0 1 17 10Z"
              clipRule="evenodd"
            />
          </svg>
          Home
        </Link>
      </header>

      <main className="stagger mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-4 pb-8 sm:justify-center sm:px-6 sm:py-10">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-xs sm:p-8">
          <SmoothHeight>
            <LoginForm />
          </SmoothHeight>
        </div>

        <div className="mt-6 space-y-3 text-center">
          <p className="text-sm text-stone-600">
            Are you a customer?{" "}
            <Link href="/c" className="font-semibold text-brand underline-offset-4 hover:underline">
              See my cards
            </Link>
          </p>
          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-stone-500">
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
                clipRule="evenodd"
              />
            </svg>
            Secured with mobile OTP login
          </p>
        </div>
      </main>
    </div>
  );
}
