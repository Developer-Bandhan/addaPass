import Link from "next/link";
import type { ReactNode } from "react";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";

// Small pieces that several admin pages use.

interface PageTitleProps {
  title: string;
  /** Adds a back arrow to this page */
  backHref?: string;
  children?: ReactNode;
}

export function PageTitle({ title, backHref, children }: PageTitleProps) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {backHref && <BackButton href={backHref} label="Back" />}
        <h1 className="truncate text-xl font-bold tracking-tight text-stone-900">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export const TotalFound = ({ total }: { total: number }) => (
  <p role="status" className="text-[13px] font-medium tabular-nums text-stone-500">
    {total.toLocaleString("en-IN")} found
  </p>
);

interface PanelProps {
  title?: string;
  /** On the right side of the title */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, action, className = "", children }: PanelProps) {
  return (
    <section className={`min-w-0 rounded-2xl border border-stone-200 bg-white ${className}`}>
      {title && (
        <div className="flex min-h-12 items-center justify-between gap-3 px-4 pt-2 sm:px-5">
          <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export interface Stat {
  label: string;
  value: ReactNode;
  note?: string;
  /** Where the list behind this number is. */
  href?: string;
}

function StatLink({ href, children }: { href: string; children: string }) {
  const className =
    "after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-stone-900";
  // Next.js does not scroll again when the same place on the page is tapped twice. A plain link does.
  return href.startsWith("#") ? (
    <a href={href} className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

/** Numbers in one box with thin lines between them. Looks best with 4 or 8 numbers, or 2 with `isPair`. */
export function StatGrid({ stats, isPair = false }: { stats: Stat[]; isPair?: boolean }) {
  return (
    <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 ${isPair ? "" : "md:grid-cols-4"}`}>
      {stats.map(({ label, value, note, href }) => (
        <div key={label} className={`relative flex flex-col bg-white px-4 py-3.5 sm:px-5 ${href ? "transition-colors hover:bg-stone-50" : ""}`}>
          <dt className="flex items-center justify-between gap-1 text-[13px] text-stone-500">
            {href ? (
              // The link covers the whole box.
              <StatLink href={href}>{label}</StatLink>
            ) : (
              label
            )}
            {href && <Icon name="arrow" className="h-3.5 w-3.5 shrink-0 text-stone-400" />}
          </dt>
          <dd className="mt-0.5 text-[22px] leading-tight font-bold tracking-tight tabular-nums text-stone-900">
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </dd>
          {note && <dd className="mt-0.5 text-xs tabular-nums text-stone-500">{note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Grey boxes while a page loads for the first time. */
export function Loading({ heights }: { heights: string[] }) {
  return (
    <div className="animate-pulse space-y-4" aria-label="Loading">
      {heights.map((height, i) => (
        <div key={i} className={`rounded-2xl border border-stone-200/70 bg-white/80 ${height}`} />
      ))}
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="px-5 py-10 text-center text-sm text-stone-500">{children}</p>
);

interface PagerProps {
  page: number;
  /** The size of the list, or only whether more follows when the size is not known. */
  list: { total: number; pageSize: number } | { hasMore: boolean };
  onPage: (page: number) => void;
}

export function Pager({ page, list, onPage }: PagerProps) {
  const pages = "total" in list ? Math.ceil(list.total / list.pageSize) : null;
  const hasNext = "hasMore" in list ? list.hasMore : page < (pages ?? 0);
  if (page === 1 && !hasNext) return null;
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-between gap-3 border-t border-stone-100 px-4 py-3 sm:px-5"
    >
      <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Previous
      </Button>
      <span className="text-[13px] tabular-nums text-stone-500">
        Page {page}
        {pages && ` of ${pages}`}
      </span>
      <Button variant="secondary" disabled={!hasNext} onClick={() => onPage(page + 1)}>
        Next
      </Button>
    </nav>
  );
}

const CONTACT =
  "inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-[13px] font-semibold " +
  "text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-stone-900";

function ContactLink({ href, icon, children }: { href: string; icon: IconName; children: string }) {
  return (
    <a href={href} target={icon === "whatsapp" ? "_blank" : undefined} rel="noreferrer" className={CONTACT}>
      <Icon name={icon} className="h-4 w-4 text-stone-500" />
      {children}
    </a>
  );
}

/** Call and WhatsApp for a 10-digit Indian number. */
export const ContactLinks = ({ phone }: { phone: string }) => (
  <div className="flex shrink-0 gap-2">
    <ContactLink href={`tel:+91${phone}`} icon="phone">
      Call
    </ContactLink>
    <ContactLink href={`https://wa.me/91${phone}`} icon="whatsapp">
      WhatsApp
    </ContactLink>
  </div>
);
