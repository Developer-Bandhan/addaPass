"use client";

import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/ui/brand-mark";
import { Icon, type IconName } from "@/components/ui/icon";
import { showError } from "@/lib/notify";
import { logout } from "@/lib/owner-api";

interface MenuLink {
  href: string;
  label: string;
  icon: IconName;
  /** The icon's tile, in the same colours as the dashboard cards. */
  tile: string;
}

const LINKS: MenuLink[] = [
  {
    href: "/owner",
    label: "Dashboard",
    icon: "home",
    tile: "bg-[#ffe7d7] text-brand",
  },
  {
    href: "/owner/reports",
    label: "Reports",
    icon: "chart",
    tile: "bg-[#fff6dc] text-amber-700",
  },
  {
    href: "/owner/customers",
    label: "Customers",
    icon: "people",
    tile: "bg-[#e7e9ff] text-indigo-700",
  },
  {
    href: "/owner/offers",
    label: "Send offer",
    icon: "bell",
    tile: "bg-[#fff3cf] text-amber-600",
  },
  {
    href: "/owner/poster",
    label: "Wall poster",
    icon: "poster",
    tile: "bg-[#fbe0d6] text-brand",
  },
  {
    href: "/owner/settings",
    label: "Edit shop",
    icon: "shop",
    tile: "bg-[#f6e3fd] text-fuchsia-700",
  },
  {
    href: "/owner/plan",
    label: "Plan and payments",
    icon: "rupee",
    tile: "bg-[#dcf6e8] text-emerald-700",
  },
  {
    href: "/owner/app-settings",
    label: "Settings",
    icon: "settings",
    tile: "bg-stone-100 text-stone-700",
  },
];

const OPENING = { duration: 0.34, ease: [0.22, 1, 0.36, 1] } as const;
const CLOSING = { duration: 0.22, ease: [0.4, 0, 0.6, 1] } as const;

/** Three lines that turn into a cross. */
function MenuIcon({ open }: { open: boolean }) {
  const line = "origin-center transition duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4.5 12h15" className={`${line} ${open ? "rotate-45" : "-translate-y-[4.5px]"}`} />
      <path d="M4.5 12h15" className={`${line} ${open ? "scale-x-0 opacity-0" : ""}`} />
      <path d="M4.5 12h15" className={`${line} ${open ? "-rotate-45" : "translate-y-[4.5px]"}`} />
    </svg>
  );
}

export function OwnerHeader() {
  const [open, setOpen] = useState(false);
  // The page the owner is on, read when the menu opens. Not usePathname: in this layout, outside a Suspense
  // boundary, it stops the build on pages with a [param] such as /owner/free/[ticketId].
  const [pathname, setPathname] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  // The menu grows out of its button and goes back into it. One `transform` text, not `scale`:
  // the phone's graphics chip then draws it, so it stays smooth while the next page loads.
  const isStill = useReducedMotion();
  const small = isStill ? "none" : "scale(0.08)";
  const full = isStill ? "none" : "scale(1)";

  // Escape closes the menu and puts the focus back on the menu button.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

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
    <>
      {/* A tap outside the menu closes it. It sits outside the header: the header's blur would hold it inside. */}
      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-20 bg-stone-900/20 print:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-xs print:hidden">
        <div className="relative mx-auto flex max-w-lg items-center justify-between px-5 py-3">
          <Link
            href="/owner"
            className="rounded-lg focus-visible:outline-2 focus-visible:outline-brand"
          >
            <BrandMark />
          </Link>
          <button
            ref={button}
            type="button"
            onClick={() => {
              setPathname(window.location.pathname);
              setOpen((v) => !v);
            }}
            aria-expanded={open}
            aria-controls="owner-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 shadow-2xs transition-colors hover:bg-stone-50 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-brand"
          >
            <MenuIcon open={open} />
          </button>

          <AnimatePresence>
            {open && (
              <m.nav
                id="owner-menu"
                aria-label="Menu"
                initial={{ opacity: 0, transform: small }}
                animate={{
                  opacity: 1,
                  transform: full,
                  transition: { ...OPENING, opacity: { duration: 0.14 } },
                }}
                exit={{
                  opacity: 0,
                  transform: small,
                  transition: { ...CLOSING, opacity: { duration: 0.12, delay: isStill ? 0 : 0.1 } },
                }}
                // The middle of the menu button, seen from the menu's own corner.
                style={{ transformOrigin: "calc(100% - 1.25rem) -2.5rem" }}
                className="absolute top-full right-5 mt-2 max-h-[calc(100dvh-5.5rem)] w-64 overflow-y-auto rounded-2xl border border-stone-200/90 bg-white p-1.5 shadow-[0_18px_40px_-16px_rgba(28,25,23,0.35)]"
              >
                <ul>
                  {LINKS.map(({ href, label, icon, tile }) => {
                    const current = pathname === href;
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          onClick={() => setOpen(false)}
                          aria-current={current ? "page" : undefined}
                          className={`flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
                            current
                              ? "bg-stone-100 text-stone-900"
                              : "text-stone-700 hover:bg-stone-50 hover:text-stone-900"
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tile}`}
                          >
                            <Icon name={icon} className="h-4.5 w-4.5" />
                          </span>
                          {label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-1 border-t border-stone-100 pt-1">
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-50">
                      <Icon name="logout" className="h-4.5 w-4.5" />
                    </span>
                    Log out
                  </button>
                </div>
              </m.nav>
            )}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
}
