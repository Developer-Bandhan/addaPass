"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense, useEffect, type ComponentType, type ReactNode } from "react";
import { BrandMark, LogoMark } from "@/components/ui/brand-mark";
import { Icon, type IconName } from "@/components/ui/icon";
import { loadAdminBadges, useAdminBadges, type AdminBadges } from "@/lib/admin-badges";
import { AdminLogout } from "./admin-logout";

interface Page {
  segment: string | null;
  href: string;
  label: string;
  icon: IconName;
  /** The number of things waiting there, shown next to the name. */
  badge?: keyof AdminBadges;
}

const PAGES: Page[] = [
  { segment: null, href: "/admin", label: "Overview", icon: "chart" },
  { segment: "shops", href: "/admin/shops", label: "Shops", icon: "shop" },
  { segment: "customers", href: "/admin/customers", label: "Customers", icon: "people" },
  { segment: "payments", href: "/admin/payments", label: "Payments", icon: "rupee", badge: "paymentsDue" },
  { segment: "profit", href: "/admin/profit", label: "Profit", icon: "sheet" },
  { segment: "activity", href: "/admin/activity", label: "Activity", icon: "clock" },
  { segment: "analytics", href: "/admin/analytics", label: "Traffic", icon: "chart" },
  { segment: "feedback", href: "/admin/feedback", label: "Feedback", icon: "chat", badge: "feedback" },
  { segment: "settings", href: "/admin/settings", label: "Settings", icon: "settings" },
];

const BADGE_TITLE: Record<keyof AdminBadges, string> = {
  feedback: "new messages",
  paymentsDue: "shops with payment due",
};

/** A small count, only when there is something waiting. */
function Count({ name, className = "" }: { name?: keyof AdminBadges; className?: string }) {
  const badges = useAdminBadges();
  const count = name && badges ? badges[name] : 0;
  if (!name || count === 0) return null;
  return (
    <span
      title={`${count} ${BADGE_TITLE[name]}`}
      className={`flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold tabular-nums text-white ${className}`}
    >
      <span className="sr-only">{BADGE_TITLE[name]}: </span>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** Loads the menu numbers on every page change, and every minute. */
function BadgeRefresher() {
  const segment = useSelectedLayoutSegment();
  useEffect(() => {
    void loadAdminBadges();
  }, [segment]);
  useEffect(() => {
    const timer = setInterval(() => void loadAdminBadges(), 60_000);
    return () => clearInterval(timer);
  }, []);
  return null;
}

const FOCUS = "focus-visible:outline-2 focus-visible:outline-stone-900";
/** In the side menu: the icon is above the word on a tablet and beside it on a computer. */
const SIDE_ITEM =
  `flex w-full cursor-pointer flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] font-medium transition-colors ${FOCUS} ` +
  "lg:flex-row lg:gap-3 lg:px-3 lg:text-sm";

interface LinksProps {
  /** The open page. Not known yet while Next.js prepares the page on the server. */
  current?: string | null;
}

const TabLinks = ({ current }: LinksProps) =>
  PAGES.map(({ segment, href, label, badge }) => (
    <Link
      key={href}
      href={href}
      aria-current={segment === current ? "page" : undefined}
      // On a small phone the tabs scroll: keep the open one in view.
      ref={segment === current ? (tab) => tab?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
      className={`flex min-h-11 shrink-0 items-center justify-center border-b-2 px-0.5 text-[12px] whitespace-nowrap min-[360px]:text-[13px] font-medium ${FOCUS} ${
        segment === current
          ? "border-stone-900 text-stone-900"
          : "border-transparent text-stone-500"
      }`}
    >
      {label}
      <Count name={badge} className="ml-1" />
    </Link>
  ));

const SideLinks = ({ current }: LinksProps) =>
  PAGES.map(({ segment, href, label, icon, badge }) => (
    <Link
      key={href}
      href={href}
      aria-current={segment === current ? "page" : undefined}
      className={`${SIDE_ITEM} ${
        segment === current
          ? "bg-stone-100 text-stone-900"
          : "text-stone-500 hover:bg-stone-50 hover:text-stone-900"
      }`}
    >
      <span className="relative">
        <Icon name={icon} className="h-5 w-5" />
        <Count name={badge} className="absolute -top-2 -right-2.5 lg:hidden" />
      </span>
      {label}
      <Count name={badge} className="ml-auto hidden lg:flex" />
    </Link>
  ));

/** Draws the links with the open page marked. */
function OpenPage({ links: Links }: { links: ComponentType<LinksProps> }) {
  return <Links current={useSelectedLayoutSegment()} />;
}

/** The menu: tabs at the top on phones, a narrow column on tablets, a wide column on computers. */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background md:flex">
      <Suspense fallback={null}>
        <BadgeRefresher />
      </Suspense>
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-white md:hidden">
        <div className="flex items-center justify-between px-4 pt-2.5">
          <Link href="/admin" className={`rounded-lg ${FOCUS}`}>
            <BrandMark subtitle="Admin" />
          </Link>
          <AdminLogout
            label="Log out"
            className={`-mr-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-stone-500 ${FOCUS}`}
          >
            <Icon name="logout" className="h-5 w-5" />
          </AdminLogout>
        </div>
        {/* The tabs can scroll sideways on phones. "relative" keeps the hidden badge text inside. */}
        <nav aria-label="Admin" className="relative flex justify-between gap-3 overflow-x-auto px-3 [scrollbar-width:none]">
          <Suspense fallback={<TabLinks />}>
            <OpenPage links={TabLinks} />
          </Suspense>
        </nav>
      </header>

      <aside className="sticky top-0 hidden h-dvh w-22 shrink-0 flex-col border-r border-stone-200 bg-white px-2 py-4 md:flex lg:w-56 lg:px-3">
        <Link href="/admin" aria-label="AddaPass admin" className={`mx-auto rounded-lg lg:mx-2 ${FOCUS}`}>
          <LogoMark className="h-9 w-9 lg:hidden" />
          <span className="hidden lg:block">
            <BrandMark subtitle="Admin" />
          </span>
        </Link>
        <nav aria-label="Admin" className="mt-6 flex-1 space-y-1 overflow-y-auto">
          <Suspense fallback={<SideLinks />}>
            <OpenPage links={SideLinks} />
          </Suspense>
        </nav>
        <AdminLogout className={`${SIDE_ITEM} text-stone-500 hover:bg-stone-50 hover:text-stone-900`}>
          <Icon name="logout" className="h-5 w-5" />
          Log out
        </AdminLogout>
      </aside>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-4 pb-10 md:px-6 md:pt-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
