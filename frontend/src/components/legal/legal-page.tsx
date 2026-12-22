import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/ui/brand-mark";
import { BUSINESS } from "@/lib/business";

const WIDTH = "mx-auto w-full max-w-3xl px-5";

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund", label: "Refunds" },
  { href: "/contact", label: "Contact" },
];

/** The frame of the Terms, Privacy, Refund and Contact pages. */
export function LegalPage({
  title,
  isPolicy = true,
  updated = BUSINESS.updated,
  children,
}: {
  title: string;
  /** Policies show when they last changed; the Contact page does not. */
  isPolicy?: boolean;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <header className={`${WIDTH} flex items-center py-4`}>
        <Link href="/" className="rounded-lg focus-visible:outline-2 focus-visible:outline-stone-900">
          <BrandMark />
        </Link>
      </header>
      <main className={`${WIDTH} flex-1 pt-6 pb-16 lg:pt-10`}>
        <h1 className="text-[28px] leading-tight font-bold tracking-tight text-stone-900 lg:text-4xl">{title}</h1>
        {isPolicy && <p className="mt-2 text-sm text-stone-500">Last updated: {updated}</p>}
        <div className="mt-8 space-y-8 text-[15px] leading-relaxed text-stone-700">{children}</div>
      </main>
      <LegalFooter />
    </div>
  );
}

/** One part of a policy, with a heading. */
export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight text-stone-900">{title}</h2>
      <div className="mt-2 space-y-3 [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">{children}</div>
    </section>
  );
}

/** The links to all four pages. Also at the bottom of the home page. */
export function LegalFooter({ isDark = false }: { isDark?: boolean }) {
  return (
    <div className={isDark ? "border-t border-white/10 bg-[#1f1713]" : "border-t border-stone-200"}>
      <div
        className={`${WIDTH.replace("max-w-3xl", isDark ? "max-w-5xl" : "max-w-3xl")} flex flex-col gap-3 py-6 text-[13px] sm:flex-row sm:items-center sm:justify-between ${
          isDark ? "text-stone-400" : "text-stone-500"
        }`}
      >
        <nav aria-label="Policies" className="-ml-2 flex flex-wrap">
          {LEGAL_LINKS.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={`flex min-h-11 items-center rounded-lg px-2 ${isDark ? "hover:text-white" : "hover:text-stone-900"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p>
          © 2026 {BUSINESS.brand} · {BUSINESS.city}, {BUSINESS.state}, India
        </p>
      </div>
    </div>
  );
}
