import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CardDemo } from "@/components/home/card-demo";
import { LegalFooter } from "@/components/legal/legal-page";
import { CounterPreview, TicketPreview } from "@/components/home/live-previews";
import { CardsPreview, CustomersPreview, OfferPreview } from "@/components/home/previews";
import { Pricing } from "@/components/home/pricing";
import { BrandMark } from "@/components/ui/brand-mark";
import { buttonClass } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";

const WIDTH = "mx-auto w-full max-w-5xl px-5";

/** The big features. Each one is shown with the real screen of the app. */
const FEATURES: { title: string; text: string; preview: ReactNode; isDark?: boolean }[] = [
  {
    title: "An old phone becomes your counter",
    text: "Open the QR on any spare phone or tablet and leave it where people pay. The code changes every 30 seconds, so an old photo of it does not work.",
    preview: <CounterPreview />,
  },
  {
    title: "Every free item is given only once",
    text: "The customer shows you a ticket with a QR. Scan it with your phone, give the item and tap Item given. The same ticket never works again.",
    preview: <TicketPreview />,
    isDark: true,
  },
  {
    title: "Bring back people who stopped coming",
    text: "Send an offer to everyone, to people who did not come for 15 days, or to those with one visit left. Then see how many opened it and came back.",
    preview: <OfferPreview />,
  },
  {
    title: "Know who your regulars are",
    text: "See every customer's name, number and visits. Write to them on WhatsApp with one tap, or download the whole list for Excel.",
    preview: <CustomersPreview />,
  },
  {
    title: "Easy for your customers too",
    text: "No app and no password. Cards from all their shops are on one page, with buttons to call, WhatsApp or find the shop on the map.",
    preview: <CardsPreview />,
  },
];

const MORE: { icon: IconName; title: string; text: string }[] = [
  { icon: "gift", title: "Your own reward", text: "You choose the free item, and how many visits it takes." },
  { icon: "clock", title: "One visit counts once", text: "A second scan within 30 minutes is not counted. You can change this time." },
  { icon: "bell", title: "Automatic alerts", text: "Customers hear from you when one visit is left, and when the free item is ready." },
  { icon: "sheet", title: "Today's numbers", text: "Visits, new customers and free items of the day, always up to date." },
  { icon: "download", title: "Wall poster", text: "Print a poster with your shop name and your offer." },
  { icon: "edit", title: "Fix a mistake", text: "Add or remove a visit by hand, with a reason." },
];

const STEPS = ["Log in with your mobile number", "Add your shop and the free item", "Open the QR on your counter"];

export default function Home() {
  return (
    <div className="flex-1 overflow-x-clip">
      <header className={`${WIDTH} flex items-center justify-between gap-2 py-4`}>
        <BrandMark />
        <nav className="-mr-1.5 flex text-[13px] font-medium whitespace-nowrap sm:-mr-2 sm:text-sm text-stone-700">
          <Link href="/c" className="flex min-h-11 items-center rounded-lg px-1.5 sm:px-2 hover:text-stone-950">
            My cards
          </Link>
          <Link href="/owner/login" className="flex min-h-11 items-center rounded-lg px-1.5 sm:px-2 hover:text-stone-950">
            Shop login
          </Link>
        </nav>
      </header>

      <main>
        <section className={`${WIDTH} stagger grid items-center gap-9 pt-6 pb-16 lg:grid-cols-2 lg:gap-16 lg:pt-14 lg:pb-28`}>
          <div>
            <h1 className="text-[32px] leading-[1.1] font-bold tracking-tight text-balance text-stone-900 lg:text-5xl">
              The loyalty card your customers can&apos;t lose
            </h1>
            <p className="mt-3.5 max-w-md text-[15px] leading-relaxed text-pretty text-stone-600 lg:mt-5 lg:text-lg">
              They scan a QR at your counter when they pay. After 5 visits they get a free item, and a good reason to
              come back.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/owner/login" className={buttonClass()}>
                Start with my shop
              </Link>
              <Link href="/c" className={buttonClass("secondary")}>
                See my cards
              </Link>
            </div>
          </div>
          <CardDemo />
        </section>

        <div className={`${WIDTH} space-y-14 lg:space-y-24`}>
          {FEATURES.map(({ title, text, preview, isDark }, i) => (
            <section key={title} className="rise-in-view grid items-center gap-5 lg:grid-cols-2 lg:gap-16">
              <div
                aria-hidden="true"
                className={`flex items-center justify-center rounded-3xl px-5 py-8 lg:min-h-105 ${
                  isDark ? "bg-[#1c1613]" : "bg-[#f0e9e0]"
                } ${i % 2 === 1 ? "lg:order-2" : ""}`}
              >
                {preview}
              </div>
              <div>
                <h2 className="text-[22px] leading-tight font-bold tracking-tight text-balance text-stone-900 lg:text-3xl">
                  {title}
                </h2>
                <p className="mt-2 max-w-md text-[15px] leading-relaxed text-pretty text-stone-600 lg:mt-3 lg:text-base">
                  {text}
                </p>
              </div>
            </section>
          ))}
        </div>

        <section className={`${WIDTH} py-16 lg:py-28`}>
          <h2 className="text-[22px] leading-tight font-bold tracking-tight text-stone-900 lg:text-3xl">
            And the small things
          </h2>
          <ul className="mt-5 grid gap-x-12 sm:grid-cols-2 lg:mt-8 lg:grid-cols-3">
            {MORE.map(({ icon, title, text }) => (
              <li key={title} className="flex gap-3.5 border-t border-stone-200 py-4 lg:py-5">
                <Icon name={icon} className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <div>
                  <h3 className="text-[15px] font-semibold text-stone-900">{title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-stone-600">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <Pricing className={WIDTH} />
      </main>

      {/* The same dark colour as the background inside the picture. */}
      <footer className="relative overflow-hidden bg-[#1f1713] text-white">
        {/* Below the text on a phone, on the right half of a wide screen. It fades into the dark. */}
        <div className="absolute inset-x-0 bottom-0 h-72 sm:inset-y-0 sm:left-1/2 sm:h-auto" aria-hidden="true">
          <Image
            src="/home/momo.webp"
            alt=""
            fill
            sizes="(min-width: 640px) 50vw, 100vw"
            className="object-cover object-[50%_45%]"
          />
          <div className="absolute inset-0 bg-linear-to-b from-[#1f1713] to-transparent to-45% sm:bg-linear-to-r" />
        </div>
        <div className={`${WIDTH} relative pt-12 pb-76 sm:pb-12 lg:py-20`}>
          <div className="sm:max-w-sm">
            <h2 className="text-2xl leading-tight font-bold tracking-tight lg:text-4xl">Start in three steps</h2>
            <ol className="mt-5 space-y-3">
              {STEPS.map((step, i) => (
                <li key={step} className="flex items-center gap-3 text-[15px] text-stone-200">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f5efe8] text-[13px] font-semibold text-[#1f1a17]">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <Link href="/owner/login" className={`${buttonClass()} mt-7 focus-visible:outline-white!`}>
              Start with my shop
            </Link>
          </div>
        </div>
      </footer>
      <LegalFooter isDark />
    </div>
  );
}
