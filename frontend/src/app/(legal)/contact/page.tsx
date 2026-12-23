import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";
import { Icon, type IconName } from "@/components/ui/icon";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Contact · AddaPass",
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  const { brand, owner, email, phone, city, state } = BUSINESS;
  const ways: { icon: IconName; label: string; value: string; href?: string }[] = [
    { icon: "chat", label: "Email", value: email, href: `mailto:${email}` },
    { icon: "phone", label: "Phone", value: `+91 ${phone}`, href: `tel:+91${phone}` },
    { icon: "whatsapp", label: "WhatsApp", value: `+91 ${phone}`, href: `https://wa.me/91${phone}` },
    { icon: "pin", label: "Address", value: `${city}, ${state}, India` },
  ];
  return (
    <LegalPage title="Contact us" isPolicy={false}>
      <p>
        Questions about {brand}, your shop, a payment or a refund? We are happy to help. We answer on working days,
        10 am to 7 pm, usually the same day.
      </p>
      <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
        {ways.map(({ icon, label, value, href }) => (
          <li key={label} className="flex items-center gap-3.5 px-4 py-3.5">
            <Icon name={icon} className="h-5 w-5 shrink-0 text-stone-500" />
            <div className="min-w-0">
              <p className="text-[13px] text-stone-500">{label}</p>
              {href ? (
                <a
                  href={href}
                  target={href.startsWith("https") ? "_blank" : undefined}
                  rel="noreferrer"
                  className="font-medium break-words text-stone-900 underline-offset-2 hover:underline"
                >
                  {value}
                </a>
              ) : (
                <p className="font-medium text-stone-900">{value}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-stone-500">
        {brand} is run by {owner}. Shop owners and customers can also send us a message from inside the app.
      </p>
    </LegalPage>
  );
}
