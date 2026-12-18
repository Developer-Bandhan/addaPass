import Image from "next/image";
import { ShopLogo } from "@/components/shop-logo";
import { Icon } from "@/components/ui/icon";

const BOX = "w-full max-w-80 rounded-2xl bg-white shadow-[0_18px_32px_-20px_rgba(28,25,23,0.45)]";

/** An offer as it looks on the customer's phone, and its results. */
export function OfferPreview() {
  return (
    <div className="w-full max-w-80 space-y-2.5">
      <div className={`${BOX} overflow-hidden`}>
        <div className="flex gap-3 p-3.5">
          <ShopLogo name="Momo Corner" url={null} className="h-9 w-9" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-stone-900">Momo Corner</p>
            <p className="text-[13px] leading-snug text-stone-600">
              We miss you! Free chutney with every plate today.
            </p>
          </div>
        </div>
        <div className="relative h-32">
          <Image src="/home/momo.webp" alt="" fill sizes="320px" className="object-cover object-[50%_43%]" />
        </div>
      </div>
      <dl className={`${BOX} grid grid-cols-3 divide-x divide-stone-100 py-3 text-center`}>
        {[
          ["Sent", 48],
          ["Opened", 21],
          ["Came back", 9],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-stone-600">{label}</dt>
            <dd className="text-lg leading-tight font-bold tabular-nums text-stone-900">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const CUSTOMERS = [
  { name: "Priya", note: "24 visits, last came today", count: "5 / 5" },
  { name: "Arjun", note: "11 visits, last came yesterday", count: "4 / 5" },
  { name: "Sneha", note: "7 visits, last came 16 days ago", count: "2 / 5" },
];

/** The owner's list of customers. */
export function CustomersPreview() {
  return (
    <ul className={`${BOX} divide-y divide-stone-100 px-3.5`}>
      {CUSTOMERS.map(({ name, note, count }) => (
        <li key={name} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-stone-900">
              {name}
              <span className="ml-2 text-[13px] font-medium tabular-nums text-stone-500">{count}</span>
            </p>
            <p className="text-[13px] text-stone-600">{note}</p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <Icon name="whatsapp" className="h-5 w-5" />
          </span>
        </li>
      ))}
    </ul>
  );
}

const CARDS = [
  { name: "Momo Corner", note: "1 Plate Momo is ready", count: null },
  { name: "Sharma Tea Stall", note: "2 more visits: 1 Masala Chai", count: "6 / 8" },
  { name: "Roll House", note: "4 more visits: 1 Egg Roll", count: "1 / 5" },
];

/** A customer's cards from several shops. */
export function CardsPreview() {
  return (
    <ul className="w-full max-w-80 space-y-2">
      {CARDS.map(({ name, note, count }) => (
        <li key={name} className={`${BOX} flex items-center gap-3 p-2.5 pr-3.5`}>
          <ShopLogo name={name} url={null} className="h-10 w-10 bg-[#2d2521]!" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-stone-900">{name}</p>
            <p className="truncate text-[13px] text-stone-600">{note}</p>
          </div>
          {count ? (
            <span className="text-[13px] font-semibold tabular-nums text-stone-900">{count}</span>
          ) : (
            <span className="rounded-full bg-brand px-2.5 py-1 text-xs leading-none font-bold text-white">FREE</span>
          )}
        </li>
      ))}
    </ul>
  );
}
