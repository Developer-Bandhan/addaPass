import Link from "next/link";
import type { ReactNode } from "react";
import { displayFont } from "@/components/home/fonts";
import { Pricing } from "@/components/home/pricing";
import { Eyebrow, WIDTH } from "@/components/home/section";
import { StartLabel } from "@/components/home/trial";
import { LegalFooter } from "@/components/legal/legal-page";
import { BrandMark } from "@/components/ui/brand-mark";
import { Icon } from "@/components/ui/icon";
import { GUIDES, type Guide } from "@/lib/guides";

const TEXT_WIDTH = "mx-auto w-full max-w-3xl px-5";
const BUTTON =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** The frame of the pages in lib/guides.ts: the look of the home page, made for reading. */
export function GuidePage({
  guide,
  eyebrow,
  heading,
  intro,
  picture,
  hasPrices = false,
  children,
}: {
  guide: Guide;
  eyebrow: string;
  heading: string;
  intro: string;
  /** A drawing of the app. Only decoration, so it is hidden from screen readers. */
  picture: ReactNode;
  hasPrices?: boolean;
  children: ReactNode;
}) {
  const others = Object.values(GUIDES).filter(({ path }) => path !== guide.path);
  return (
    <div className={`${displayFont.variable} flex flex-1 flex-col overflow-x-clip bg-[#f7f0e6]`}>
      <header className={`${WIDTH} flex items-center justify-between py-4`}>
        <Link href="/" aria-label="AddaPass home" className="rounded-lg focus-visible:outline-2 focus-visible:outline-brand">
          <BrandMark />
        </Link>
        <Link
          href="/owner/login"
          className="inline-flex min-h-11 items-center rounded-full bg-[#2a1a12] px-5 text-sm font-semibold text-white transition-colors hover:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        >
          Start now
        </Link>
      </header>

      <main className="flex-1">
        <div className="px-2 sm:px-4">
          <div className="overflow-hidden rounded-[32px] bg-[#fdf8f1] sm:rounded-[44px]">
            <div className={`${WIDTH} grid items-center gap-12 py-12 lg:grid-cols-[1fr_auto] lg:gap-20 lg:py-20`}>
              <div>
                <Eyebrow>{eyebrow}</Eyebrow>
                <h1 className="headline mt-5 max-w-2xl text-[46px] text-balance text-[#2a1a12] sm:text-6xl lg:text-7xl">
                  {heading}
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-stone-600 sm:text-lg">{intro}</p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/owner/login" className={`${BUTTON} bg-brand text-white hover:bg-[#a8360a]`}>
                    <StartLabel />
                    <Icon name="arrow" className="h-4 w-4" />
                  </Link>
                  <Link href="/" className={`${BUTTON} bg-white text-stone-900 ring-1 ring-stone-200 hover:ring-stone-300`}>
                    See how AddaPass works
                  </Link>
                </div>
              </div>
              <div className="flex justify-center lg:pr-6" aria-hidden="true">
                {picture}
              </div>
            </div>
          </div>
        </div>

        <article className={`${TEXT_WIDTH} space-y-14 py-14 lg:space-y-20 lg:py-20`}>{children}</article>

        {hasPrices && <Pricing />}

        <nav aria-label="More for shop owners" className={`${TEXT_WIDTH} pb-16 lg:pb-24`}>
          <h2 className="text-xl font-bold tracking-tight text-[#2a1a12]">More for shop owners</h2>
          <ul className="mt-4 space-y-2.5">
            {others.map(({ path, label }) => (
              <li key={path}>
                <Link
                  href={path}
                  className="flex min-h-14 items-center justify-between gap-4 rounded-2xl bg-white px-5 py-3 font-semibold text-stone-900 ring-1 ring-stone-200 transition-colors hover:ring-stone-300 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {label}
                  <Icon name="arrow" className="h-4 w-4 shrink-0 text-stone-400" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>

      <LegalFooter isDark />
    </div>
  );
}

/** One part of the text, with a heading. */
export function GuideSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl leading-tight font-bold tracking-tight text-balance text-[#2a1a12] sm:text-3xl">{title}</h2>
      <div className="mt-4 space-y-4 text-base leading-relaxed text-stone-700 sm:text-[17px]">{children}</div>
    </section>
  );
}

/** Points with a short title and a text, numbered when the order matters. */
export function GuideList({
  items,
  isNumbered = false,
  start = 1,
}: {
  items: { title: string; text: string }[];
  isNumbered?: boolean;
  /** The first number, for a list that continues an earlier one */
  start?: number;
}) {
  const List = isNumbered ? "ol" : "ul";
  return (
    <List className="space-y-3" {...(isNumbered && { start })}>
      {items.map(({ title, text }, i) => (
        <li key={title} className="flex gap-4 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-brand">
            {isNumbered ? start + i : <Icon name="check" className="h-4 w-4" />}
          </span>
          <div>
            <h3 className="font-semibold text-stone-900">{title}</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-stone-600">{text}</p>
          </div>
        </li>
      ))}
    </List>
  );
}

/** A table. The first column names the row. On a very small phone it scrolls sideways inside itself. */
export function GuideTable({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="overflow-x-auto rounded-2xl bg-white ring-1 ring-stone-200 focus-visible:outline-2 focus-visible:outline-brand"
    >
      <table className="w-full text-left text-[13px] leading-snug sm:text-[15px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-[#efe2cf] text-[13px] text-[#2a1a12]">
          <tr>
            {head.map((cell) => (
              <th key={cell} scope="col" className="px-2.5 py-3 sm:px-4 font-semibold">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-stone-100 align-top">
              <th scope="row" className="px-2.5 py-3 sm:px-4 font-semibold text-stone-900">
                {name}
              </th>
              {cells.map((cell, i) => (
                <td key={head[i + 1]} className="px-2.5 py-3 sm:px-4 text-stone-700">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function GuideQuestions({ items }: { items: { q: string; a: string }[] }) {
  return (
    <GuideSection title="Common questions">
      <dl className="space-y-6">
        {items.map(({ q, a }) => (
          <div key={q}>
            <dt className="font-semibold text-stone-900">{q}</dt>
            <dd className="mt-1">{a}</dd>
          </div>
        ))}
      </dl>
    </GuideSection>
  );
}

export function GuideLink({ guide, children }: { guide: Guide; children: ReactNode }) {
  return (
    <Link href={guide.path} className="font-semibold text-brand underline underline-offset-4">
      {children}
    </Link>
  );
}
