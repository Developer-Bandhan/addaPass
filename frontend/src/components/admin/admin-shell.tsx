"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense, type ComponentType, type ReactNode } from "react";
import { BrandMark, LogoMark } from "@/components/ui/brand-mark";
import { Icon, type IconName } from "@/components/ui/icon";
import { AdminLogout } from "./admin-logout";

interface Page {
  segment: string | null;
  href: string;
  label: string;
  icon: IconName;
  /** Not in the phone tabs, where there is no room: the overview links to it. */
  isSideOnly?: boolean;
}

const PAGES: Page[] = [
  { segment: null, href: "/admin", label: "Overview", icon: "chart" },
  { segment: "shops", href: "/admin/shops", label: "Shops", icon: "shop" },
  { segment: "customers", href: "/admin/customers", label: "Customers", icon: "people" },
  { segment: "payments", href: "/admin/payments", label: "Payments", icon: "rupee" },
  { segment: "activity", href: "/admin/activity", label: "Activity", icon: "clock" },
  { segment: "feedback", href: "/admin/feedback", label: "Feedback", icon: "chat", isSideOnly: true },
];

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
  PAGES.filter((page) => !page.isSideOnly).map(({ segment, href, label }) => (
    <Link
      key={href}
      href={href}
      aria-current={segment === current ? "page" : undefined}
      className={`flex min-h-11 items-center justify-center border-b-2 px-0.5 text-[12px] min-[360px]:text-[13px] font-medium ${FOCUS} ${
        segment === current
          ? "border-stone-900 text-stone-900"
          : "border-transparent text-stone-500"
      }`}
    >
      {label}
    </Link>
  ));

const SideLinks = ({ current }: LinksProps) =>
  PAGES.map(({ segment, href, label, icon }) => (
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
      <Icon name={icon} className="h-5 w-5" />
      {label}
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
        <nav aria-label="Admin" className="flex justify-between px-3">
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
