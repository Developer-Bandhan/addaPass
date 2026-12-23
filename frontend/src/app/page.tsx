import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardDemo } from "@/components/home/card-demo";
import { Faq } from "@/components/home/faq";
import { displayFont } from "@/components/home/fonts";
import { LandingNav } from "@/components/home/landing-nav";
import {
  AlertsPreview,
  CounterPhone,
  CounterScreen,
  CustomerPhone,
  RewardsPreview,
  ScanScreen,
  SetupScreen,
  TicketScreen,
} from "@/components/home/mockups";
import { TicketPreview } from "@/components/home/live-previews";
import { CardsPreview, CustomersPreview, OfferPreview } from "@/components/home/previews";
import { Pricing } from "@/components/home/pricing";
import { StartLabel, TrialTick } from "@/components/home/trial";
import { Eyebrow, SectionTitle, Squiggle, WIDTH } from "@/components/home/section";
import { TutorialVideo } from "@/components/home/tutorial-video";
import { LegalFooter } from "@/components/legal/legal-page";
import { Icon, type IconName } from "@/components/ui/icon";
import { BUSINESS } from "@/lib/business";

/*
 * The home page. Every fact on it comes from docs/SPEC.md; names and numbers in the
 * pictures are examples. Prices come from the server (Pricing).
 */

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Tells Google the name of the site and who runs it. Not visible on the page. */
const SITE_DATA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: BUSINESS.brand,
  url: `${BUSINESS.website}/`,
  publisher: {
    "@type": "Organization",
    name: BUSINESS.brand,
    url: `${BUSINESS.website}/`,
    logo: `${BUSINESS.website}/icons/icon-512.png`,
  },
};

const INK = "text-[#2a1a12]";
const BUTTON =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-all active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const SHOP_TYPES = ["Momo stalls", "Tea stalls", "Roll counters", "Juice shops", "Small bakeries", "Cafes", "Snack corners"];

const FOR_OWNER = [
  "More people come back to finish their card",
  "A list of your regulars with names and numbers",
  "Send offers to their phones, with no SMS cost",
  "See which offers really bring people back",
  "Nothing to print, and nothing to lose or fake",
];

const FOR_CUSTOMER = [
  "Nothing to pay, ever",
  "Scan the QR, then name, number and OTP once",
  "All their shop cards on one page",
  "A message when the free item is ready",
  "Works on Android and iPhone",
];

const STEPS: { title: string; text: string; screen: ReactNode }[] = [
  {
    title: "Set up your shop",
    text: "Log in with your mobile number and OTP. Add your shop, the free item and how many visits it takes.",
    screen: <SetupScreen />,
  },
  {
    title: "Put a phone at the counter",
    text: "Open Counter QR on an old phone or tablet. The screen stays on and the code changes every 30 seconds.",
    screen: <CounterScreen />,
  },
  {
    title: "Customers scan when they pay",
    text: "The first time they type their name and number, and the OTP we send. After that, one scan counts the visit.",
    screen: <ScanScreen />,
  },
  {
    title: "Give the free item",
    text: "A full card shows a free item ticket. Scan it, or tap Item given on their phone. It works only once.",
    screen: <TicketScreen />,
  },
];

const SMALL_FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "chart", title: "Today's numbers", text: "Visits, new customers and free items given today." },
  { icon: "sheet", title: "Offer results", text: "How many got each offer, opened it and came back." },
  // Off for now, like the CSV download itself (user decision, 2026-12-21).
  // { icon: "download", title: "Download as CSV", text: "Your full customer list, for Excel, any time." },
  { icon: "edit", title: "Fix a visit by hand", text: "Add or remove a stamp, with a reason." },
  { icon: "shop", title: "Wall poster", text: "Print a poster with your shop name, free item and three steps." },
  { icon: "people", title: "Staff can run it", text: "The counter phone works without the owner's login." },
  { icon: "phone", title: "Install like an app", text: "Put AddaPass Shop on your phone's home screen." },
  { icon: "rupee", title: "Pay by UPI", text: "Or card or netbanking, with discount codes." },
];

const BENEFITS: { title: string; text: string }[] = [
  { title: "More repeat customers", text: "People come back to finish their card instead of going to the next stall." },
  { title: "Chosen over the shop next door", text: "They already have stamps with you, so they pick your shop." },
  {
    title: "Your customers, your list",
    text: "Big apps like Swiggy and Zomato keep the customer data. With AddaPass, the names and numbers belong to you.",
  },
  {
    title: "Fill the slow days",
    text: "Send an offer to people who have not come in 15 days, or for a festival or a new item, straight to their phone.",
  },
  { title: "Know your regulars", text: "See who comes most, who has stopped coming, and who is one visit away." },
  { title: "Less than a plate of momos a week", text: "One small monthly fee, nothing more." },
  { title: "Ready in a few minutes", text: "Use an old phone your shop already has. No new machine, no technical knowledge." },
  { title: "A modern look for a small shop", text: "A clean, trusted card that your customers carry on their phone." },
];

const TRUST: { icon: IconName; title: string; text: string }[] = [
  { icon: "qr", title: "QR changes every 30 seconds", text: "A photo of the QR shared on WhatsApp does not work from home." },
  { icon: "shield", title: "Counted on our server", text: "Not on the customer's phone, so nobody can edit their stamps." },
  { icon: "clock", title: "A gap between visits", text: "You set it, like 30 minutes, so nobody collects many stamps at once." },
  { icon: "gift", title: "Each ticket works once", text: "And it never expires, so a mistaken tap costs the customer nothing." },
  { icon: "lock", title: "Your data stays yours", text: "Each owner sees only their own customers. Data is never sold." },
  { icon: "phone", title: "No passwords", text: "Log in with your mobile number and an OTP. Nothing to forget." },
  { icon: "bell", title: "No spam", text: "Offers are limited per day and month, so customers keep notifications on." },
  { icon: "check", title: "Earned items are safe", text: "If a plan ends, customers keep their free items. Nobody is told why." },
];

export default function Home() {
  return (
    <div className={`${displayFont.variable} flex-1 overflow-x-clip bg-[#f7f0e6]`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_DATA).replace(/</g, "\\u003c") }}
      />
      <LandingNav />

      <main>
        <Hero />
        <ShopTypes />
        <WhatItIs />
        <HowItWorks />
        <VideoSection />
        <Features />
        <TryIt />
        <Benefits />
        <Trust />
        <Pricing />
        <Faq />
        <FinalCall />
      </main>

      <LegalFooter isDark />
    </div>
  );
}

/** A small card that floats around the phones at the top. */
function Floating({ className, delay, children }: { className: string; delay: number; children: ReactNode }) {
  return (
    <div className={`absolute hidden lg:block ${className}`}>
      <div className="animate-pop" style={{ animationDelay: `${delay}ms` }}>
        <div className="float" style={{ animationDelay: `${delay * 2}ms` }}>
          {children}
        </div>
      </div>
    </div>
  );
}

const FLOAT_CARD = "rounded-3xl bg-white p-4 shadow-[0_24px_48px_-24px_rgba(42,24,14,0.45)] ring-1 ring-black/5";

function Hero() {
  return (
    // The warm frame around the cream panel.
    <div className="bg-[radial-gradient(70%_80%_at_100%_0%,#fbbf24_0%,transparent_60%),radial-gradient(60%_90%_at_0%_100%,#ea580c_0%,transparent_65%),linear-gradient(140deg,#3b1d0e,#7c2d12)] p-2 sm:p-4">
      <section className="relative overflow-hidden rounded-[28px] bg-[#fdf8f1] pt-28 sm:rounded-[44px] sm:pt-36">
        <div className={`${WIDTH} stagger text-center`}>
          <div>
            <Eyebrow>Digital loyalty card for food shops</Eyebrow>
          </div>
          <h1 className={`headline mx-auto mt-5 max-w-5xl text-[54px] sm:text-[92px] lg:text-[124px] ${INK}`}>
            Make every customer a{" "}
            <span className="relative inline-block text-brand">
              regular
              <Squiggle className="absolute inset-x-0 -bottom-2 h-3 w-full text-amber-400 sm:-bottom-3 sm:h-4" />
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty text-stone-600 sm:text-lg">
            Give your customers a reason to come back. They scan at your counter, earn rewards with every visit and get a free item when they reach their goal.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/owner/login" className={`${BUTTON} bg-brand text-white shadow-[0_12px_24px_-10px_rgba(194,65,12,0.7)] hover:bg-[#a8360a]`}>
              <StartLabel />
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
            <a href="#video" className={`${BUTTON} bg-white text-stone-900 ring-1 ring-stone-200 hover:ring-stone-300`}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2a1a12] text-white">
                <Icon name="play" className="ml-0.5 h-3.5 w-3.5" />
              </span>
              Watch the video
            </a>
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-stone-600">
            <TrialTick />
            {["Free for customers", "Just scan to join", "Android and iPhone"].map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Icon name="check" className="h-4 w-4 text-green-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* The phones, cut off by the bottom of the panel. */}
        <div className="relative mx-auto mt-14 h-[340px] max-w-6xl sm:mt-16 sm:h-[420px]">
          <div className="absolute inset-x-3 top-[34%] bottom-0 rounded-t-[32px] bg-[#f3e5d1] sm:inset-x-6" aria-hidden="true" />
          <div className="relative flex justify-center" aria-hidden="true">
            <div className="animate-rise mt-10 -rotate-6 [animation-delay:300ms]">
              <CounterPhone />
            </div>
            <div className="animate-rise -ml-20 rotate-[5deg] [animation-delay:450ms] sm:-ml-6">
              <CustomerPhone />
            </div>
          </div>

          <Floating className="top-6 left-10 xl:left-16" delay={700}>
            <div className={`${FLOAT_CARD} w-52 -rotate-3 text-center`}>
              <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-brand">
                <Icon name="camera" className="h-6 w-6" />
              </span>
              <p className={`headline mt-3 text-[28px] ${INK}`}>Just scan</p>
              <p className="mt-1 text-xs text-stone-500">With the phone camera</p>
            </div>
          </Floating>
          <Floating className="bottom-10 left-8 xl:left-14" delay={900}>
            <div className="flex items-center gap-3">
              <p className={`headline text-[76px] normal-case ${INK}`}>₹0</p>
              <p className="text-sm leading-snug text-stone-600">
                for your
                <br />
                customers
              </p>
            </div>
          </Floating>
          <Floating className="top-14 right-10 xl:right-16" delay={1100}>
            <div className={`${FLOAT_CARD} flex w-60 items-center gap-3 rotate-2`}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
                <Icon name="check" className="h-5 w-5" />
              </span>
              <div className="text-left">
                <p className="text-sm font-semibold text-stone-900">Visit counted</p>
                <p className="text-xs text-stone-500">Priya · 4 of 5 · Momo Corner</p>
              </div>
            </div>
          </Floating>
          <Floating className="right-8 bottom-12 xl:right-14" delay={1300}>
            <div className="flex items-center gap-3">
              <p className={`headline text-[76px] normal-case ${INK}`}>30s</p>
              <p className="text-sm leading-snug text-stone-600">
                a new QR,
                <br />
                so no fake stamps
              </p>
            </div>
          </Floating>
        </div>
      </section>
    </div>
  );
}

/** The kinds of shops, running sideways. */
function ShopTypes() {
  const row = (isCopy: boolean) => (
    <ul className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={isCopy || undefined}>
      {SHOP_TYPES.map((type) => (
        <li key={type} className="flex items-center gap-8">
          <span className="headline text-3xl text-[#fdf6ec] sm:text-4xl">{type}</span>
          <span className="text-2xl text-amber-400">✱</span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="relative z-10 -mx-4 mt-10 -rotate-[1.5deg] bg-[#2a1a12] py-4 sm:mt-14 sm:py-5">
      <p className="sr-only">Made for {SHOP_TYPES.join(", ")}.</p>
      <div className="marquee flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}

function CheckList({ items, isDark }: { items: string[]; isDark?: boolean }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[15px]">
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              isDark ? "bg-amber-400 text-[#2a1a12]" : "bg-brand text-white"
            }`}
          >
            <Icon name="check" className="h-3.5 w-3.5" />
          </span>
          <span className={isDark ? "text-stone-200" : "text-stone-700"}>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function WhatItIs() {
  return (
    <section className={`${WIDTH} py-20 lg:py-32`}>
      <SectionTitle
        eyebrow="What is AddaPass?"
        title="A loyalty card that lives on the phone"
        text="Your customers scan at the counter, collect visits and win free items. It cannot be lost or faked. You get regulars who keep coming back."
      />
      <div className="mt-12 grid gap-4 lg:mt-16 lg:grid-cols-2">
        <div className="rise-in-view relative overflow-hidden rounded-[32px] bg-[#2a1a12] p-7 text-white sm:p-10">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-brand/40 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-amber-300">
              <Icon name="shop" className="h-6 w-6" />
            </span>
            <h3 className="headline mt-5 text-4xl text-[#fdf6ec] sm:text-5xl">For you, the shop owner</h3>
            <CheckList items={FOR_OWNER} isDark />
          </div>
        </div>
        <div className="rise-in-view relative overflow-hidden rounded-[32px] bg-white p-7 ring-1 ring-stone-200 sm:p-10">
          <div className="absolute -right-24 -bottom-24 h-64 w-64 rounded-full bg-amber-200/60 blur-3xl" aria-hidden="true" />
          <div className="relative">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-brand">
              <Icon name="people" className="h-6 w-6" />
            </span>
            <h3 className={`headline mt-5 text-4xl sm:text-5xl ${INK}`}>For your customers</h3>
            <CheckList items={FOR_CUSTOMER} />
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-24 px-2 sm:px-4">
      <div className="rounded-[32px] bg-[#efe2cf] py-20 sm:rounded-[44px] lg:py-28">
        <div className={WIDTH}>
          <SectionTitle
            eyebrow="Just 4 easy steps"
            title="How it works"
            text="Set up once in a few minutes. After that, your counter does the work."
          />
          <div className="relative mt-12 lg:mt-20">
            {/* A hand-drawn arrow from step 1 to step 2. */}
            <svg
              viewBox="0 0 120 80"
              className="absolute -top-14 left-[19%] hidden h-20 w-32 text-brand lg:block"
              aria-hidden="true"
            >
              <path pathLength={1} className="draw-line" d="M6 20C40 0 90 4 108 52" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
              <path d="m96 46 12 8 4-14" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map(({ title, text, screen }, i) => (
                <li
                  key={title}
                  className={`rise-in-view flex flex-col overflow-hidden rounded-[28px] bg-[#fdf8f1] text-center shadow-[0_20px_40px_-32px_rgba(42,24,14,0.6)] ${
                    i % 2 === 1 ? "lg:mt-12" : ""
                  }`}
                >
                  <div className="flex-1 px-5 pt-6 pb-6">
                    <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-stone-700 ring-1 ring-stone-200">
                      Step {i + 1}
                    </span>
                    <h3 className={`mt-3 text-lg leading-tight font-bold tracking-tight ${INK}`}>{title}</h3>
                    <p className="mx-auto mt-2 max-w-64 text-sm leading-relaxed text-stone-600">{text}</p>
                  </div>
                  <div aria-hidden="true">{screen}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

/** What the tutorial shows, under the video. */
const VIDEO_POINTS = ["Set up your shop and the free item", "Put the counter QR on a phone", "Count visits and give free items"];

function VideoSection() {
  return (
    <section id="video" className="scroll-mt-24 px-2 py-20 sm:px-4 lg:py-28">
      <div className="relative overflow-hidden rounded-4xl bg-[#1f1713] py-16 sm:rounded-[44px] lg:py-24">
        {/* Warm light, and a soft dot grid that fades out to the sides. */}
        <div className="absolute -top-40 left-1/2 h-96 w-3xl -translate-x-1/2 rounded-full bg-brand/40 blur-3xl" aria-hidden="true" />
        <div className="absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl" aria-hidden="true" />
        <div
          className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] bg-size-[22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
          aria-hidden="true"
        />

        <div className={`${WIDTH} relative`}>
          <SectionTitle
            eyebrow="Tutorial"
            title="Watch how it works"
            text="A step-by-step video for shop owners. Watch it once, then set up your shop in a few minutes."
            isDark
          />

          <div className="rise-in-view relative mx-auto mt-10 max-w-5xl lg:mt-14">
            <div className="absolute inset-x-10 -bottom-6 h-1/2 rounded-full bg-brand/40 blur-3xl" aria-hidden="true" />
            {/* A thin warm edge around a dark frame, like a screen. */}
            <div className="relative rounded-[26px] bg-linear-to-br from-amber-300/70 via-white/10 to-brand/70 p-px sm:rounded-[34px]">
              <div className="rounded-[25px] bg-[#140d09] p-1.5 sm:rounded-[33px] sm:p-2">
                <TutorialVideo />
              </div>
            </div>
          </div>

          <ol className="mx-auto mt-8 grid max-w-5xl gap-3 sm:grid-cols-3 lg:mt-10">
            {VIDEO_POINTS.map((point, i) => (
              <li
                key={point}
                className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 text-[15px] text-stone-200 ring-1 ring-white/10"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-[#2a1a12]">
                  {i + 1}
                </span>
                {point}
              </li>
            ))}
          </ol>

          <div className="mt-10 flex justify-center">
            <Link href="/owner/login" className={`${BUTTON} bg-brand text-white hover:bg-[#d9531a] focus-visible:outline-white`}>
              <StartLabel />
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/** One box of the features grid: a picture on top and the words below. */
function Tile({
  title,
  text,
  children,
  className = "",
  isDark = false,
}: {
  title: string;
  text: string;
  children: ReactNode;
  className?: string;
  isDark?: boolean;
}) {
  return (
    <div
      className={`rise-in-view group flex flex-col overflow-hidden rounded-[28px] ${
        isDark ? "bg-[#1c1613] text-white" : "bg-white ring-1 ring-stone-200"
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className={`flex min-h-64 flex-1 items-center justify-center p-6 transition-transform duration-500 group-hover:scale-[1.03] ${
          isDark ? "" : "bg-[#f7efe3]"
        }`}
      >
        {children}
      </div>
      <div className="p-6">
        <h3 className={`text-xl leading-tight font-bold tracking-tight ${isDark ? "text-white" : "text-stone-900"}`}>
          {title}
        </h3>
        <p className={`mt-2 text-[15px] leading-relaxed ${isDark ? "text-stone-300" : "text-stone-600"}`}>{text}</p>
      </div>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className={`${WIDTH} scroll-mt-24 pb-20 lg:pb-32`}>
      <SectionTitle
        eyebrow="Features"
        title="Everything a small shop needs"
        text="Simple screens in plain English, made for a busy counter and a busy owner."
      />
      <div className="mt-12 grid gap-4 md:grid-cols-2 lg:mt-16 lg:grid-cols-3">
        <Tile
          className="lg:col-span-2"
          title="Send offers straight to their phones"
          text="A festival, a new item or a slow day? Send a title, a message and a picture to all customers, to those who have not come for some days, or to those one visit away. No SMS cost for you."
        >
          <OfferPreview />
        </Tile>
        <Tile
          isDark
          title="Every free item is given only once"
          text="Scan the customer's ticket, or tap Item given on their phone. A live clock stops screenshots."
        >
          <TicketPreview />
        </Tile>
        <Tile
          title="Know your regulars"
          text="Search and filter: free item ready, one visit away, or not seen for 15 days. WhatsApp or call with one tap."
        >
          <CustomersPreview />
        </Tile>
        <Tile
          title="Messages that send themselves"
          text="Reminders when a free item is close or ready, and a “We miss you” message after 7, 14, 21 or 30 days away."
        >
          <AlertsPreview />
        </Tile>
        <Tile
          title="Up to 10 rewards on one card"
          text="A small gift at visit 5 and 10, a big combo at visit 30. A gift not taken is never lost."
        >
          <RewardsPreview />
        </Tile>
      </div>

      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SMALL_FEATURES.map(({ icon, title, text }) => (
          <li key={title} className="rise-in-view rounded-3xl bg-white p-5 ring-1 ring-stone-200 transition-colors hover:ring-stone-300">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-brand">
              <Icon name={icon} className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-[15px] font-semibold text-stone-900">{title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-stone-600">{text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TryIt() {
  return (
    <section className="px-2 sm:px-4">
      <div className="relative overflow-hidden rounded-[32px] bg-[linear-gradient(135deg,#fde7c4,#f9c98a)] sm:rounded-[44px]">
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-brand/25 blur-3xl" aria-hidden="true" />
        <div className={`${WIDTH} relative grid items-center gap-10 py-20 lg:grid-cols-2 lg:gap-16 lg:py-28`}>
          <div className="rise-in-view">
            <Eyebrow>Try it now</Eyebrow>
            <h2 className={`headline mt-4 text-[44px] sm:text-6xl lg:text-[76px] ${INK}`}>Tap to collect a stamp</h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-stone-700 sm:text-lg">
              This is the card your customers see. Every tap here is one visit. Fill it up and see the free item
              appear.
            </p>
            <p className="mt-8 text-sm font-semibold text-stone-700">One page for all their shop cards</p>
            <div className="mt-3 max-w-sm" aria-hidden="true">
              <CardsPreview />
            </div>
          </div>
          <div className="rise-in-view">
            <CardDemo />
          </div>
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section className={`${WIDTH} grid gap-10 py-20 lg:grid-cols-12 lg:gap-16 lg:py-32`}>
      <div className="lg:col-span-5">
        <div className="lg:sticky lg:top-32">
          <SectionTitle
            isLeft
            eyebrow="Why AddaPass"
            title="What your shop gets"
            text="Made for momo, chai and roll counters that want more regulars without spending on ads."
          />
          <Link href="/owner/login" className={`${BUTTON} mt-8 bg-[#2a1a12] text-white hover:bg-brand`}>
            <StartLabel />
            <Icon name="arrow" className="h-4 w-4" />
          </Link>
        </div>
      </div>
      <ol className="lg:col-span-7">
        {BENEFITS.map(({ title, text }, i) => (
          <li key={title} className="rise-in-view flex gap-5 border-t border-stone-300/70 py-6 sm:gap-8">
            <span className="headline w-12 shrink-0 text-4xl text-brand tabular-nums">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h3 className="text-xl leading-tight font-bold tracking-tight text-stone-900">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-stone-600">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Trust() {
  return (
    <section className="px-2 sm:px-4">
      <div className="relative overflow-hidden rounded-[32px] bg-[#2a1a12] py-20 sm:rounded-[44px] lg:py-28">
        <div className="absolute -top-40 -right-20 h-96 w-96 rounded-full bg-brand/30 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-40 -left-20 h-96 w-96 rounded-full bg-amber-500/15 blur-3xl" aria-hidden="true" />
        <div className={`${WIDTH} relative`}>
          <SectionTitle
            isDark
            eyebrow="Safe and fair"
            title="No fake stamps. No spam."
            text="Built to be fair for you and for your customers."
          />
          <ul className="mt-12 grid gap-px overflow-hidden rounded-[28px] bg-white/10 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
            {TRUST.map(({ icon, title, text }) => (
              <li key={title} className="bg-[#2a1a12] p-6 transition-colors hover:bg-[#33211a]">
                <Icon name={icon} className="h-7 w-7 text-amber-300" />
                <h3 className="mt-5 text-base font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-400">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function FinalCall() {
  return (
    <section className="px-2 pb-2 sm:px-4 sm:pb-4">
      <div className="relative overflow-hidden rounded-[32px] bg-[#1f1713] text-white sm:rounded-[44px]">
        {/* Below the text on a phone, on the right half of a wide screen: the counter QR of a tea
            stall, so the page is not only about momos. Cut off by the bottom on a phone. */}
        <div className="absolute inset-x-0 bottom-0 h-80 overflow-hidden sm:inset-y-0 sm:left-1/2 sm:h-auto" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 h-120 w-120 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/35 blur-3xl" />
          <div className="absolute top-1/3 left-[60%] h-64 w-64 rounded-full bg-amber-400/25 blur-3xl" />
          <div className="absolute inset-x-0 top-8 flex justify-center sm:inset-y-0 sm:top-0 sm:items-center">
            <div className="relative rotate-[4deg]">
              <CounterPhone className="w-60 lg:w-64" shop="Chai Point" reward="1 Masala Chai" visits={8} />
              <div className={`${FLOAT_CARD} absolute top-24 -left-36 hidden w-52 -rotate-3 items-center gap-3 lg:flex`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-600 text-white">
                  <Icon name="check" className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-stone-900">Visit counted</p>
                  <p className="text-xs text-stone-500">Rahul · 7 of 8</p>
                </div>
              </div>
              <div className={`${FLOAT_CARD} absolute -right-32 bottom-28 hidden w-48 rotate-2 items-center gap-3 lg:flex`}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-brand">
                  <Icon name="gift" className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-stone-900">Free item ready</p>
                  <p className="text-xs text-stone-500">1 Masala Chai</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className={`${WIDTH} relative pt-16 pb-80 sm:pb-16 lg:py-28`}>
          <div className="rise-in-view sm:max-w-md">
            <Eyebrow isDark>Start today</Eyebrow>
            <h2 className="headline mt-4 text-[48px] text-[#fdf6ec] sm:text-6xl lg:text-[80px]">
              Give them a reason to come back
            </h2>
            <ol className="mt-7 space-y-3">
              {["Log in with your mobile number", "Add your shop and the free item", "Open the QR on your counter"].map(
                (step, i) => (
                  <li key={step} className="flex items-center gap-3 text-[15px] text-stone-200">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[13px] font-bold text-[#2a1a12]">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ),
              )}
            </ol>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/owner/login" className={`${BUTTON} bg-brand text-white hover:bg-[#d9531a] focus-visible:outline-white`}>
                <StartLabel />
              </Link>
              <Link href="/c" className={`${BUTTON} bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/15 focus-visible:outline-white`}>
                See my cards
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
