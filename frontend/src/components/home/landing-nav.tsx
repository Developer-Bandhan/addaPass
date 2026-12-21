"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/ui/brand-mark";
import { Icon } from "@/components/ui/icon";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#video", label: "Video" },
  { href: "#features", label: "Features" },
  { href: "#price", label: "Price" },
  { href: "#faq", label: "Questions" },
];

const PILL =
  "min-h-11 items-center whitespace-nowrap justify-center rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** The bar at the top. It stays while scrolling and turns white once the page moves. */
export function LandingNav() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const update = () => setIsScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <div className="fixed inset-x-0 top-4 z-50 px-4 sm:top-7 sm:px-8">
      <header
        className={`mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full py-2 pr-2 pl-4 transition-all duration-300 ${
          isScrolled || isOpen
            ? "bg-white/85 shadow-[0_10px_30px_-12px_rgba(42,24,14,0.35)] ring-1 ring-black/5 backdrop-blur-lg"
            : "bg-transparent"
        }`}
      >
        <Link href="/" aria-label="AddaPass home" className="rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <BrandMark />
        </Link>

        <nav aria-label="Main" className="hidden items-center lg:flex">
          {LINKS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-900/5 hover:text-stone-950"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <Link href="/c" className={`${PILL} hidden px-4 text-stone-700 hover:text-stone-950 sm:inline-flex`}>
            My cards
          </Link>
          <Link href="/owner/login" className={`${PILL} inline-flex bg-[#2a1a12] text-white hover:bg-brand`}>
            Start now
          </Link>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            aria-controls="landing-menu"
            aria-label={isOpen ? "Close menu" : "Open menu"}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-stone-800 hover:bg-stone-900/5 focus-visible:outline-2 focus-visible:outline-brand lg:hidden"
          >
            <Icon name={isOpen ? "close" : "menu"} className="h-5 w-5" />
          </button>
        </div>
      </header>

      {isOpen && (
        <nav
          id="landing-menu"
          aria-label="Main"
          className="animate-rise mx-auto mt-2 max-w-6xl rounded-3xl bg-white/95 p-2 shadow-[0_20px_40px_-16px_rgba(42,24,14,0.4)] ring-1 ring-black/5 backdrop-blur-lg lg:hidden"
        >
          {[...LINKS, { href: "/c", label: "My cards" }].map(({ href, label }) => (
            <a
              key={href}
              href={href}
              onClick={() => setIsOpen(false)}
              className="flex min-h-12 items-center justify-between rounded-2xl px-4 text-[15px] font-medium text-stone-800 hover:bg-stone-100"
            >
              {label}
              <Icon name="arrow" className="h-4 w-4 text-stone-400" />
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
