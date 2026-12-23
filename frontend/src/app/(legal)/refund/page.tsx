import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Part } from "@/components/legal/legal-page";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Refund and Cancellation Policy · AddaPass",
  alternates: { canonical: "/refund" },
};

export default function RefundPage() {
  const { brand, email, phone } = BUSINESS;
  return (
    <LegalPage title="Refund and Cancellation Policy">
      <Part title="1. Who pays">
        <p>
          Only shop owners pay, for a plan of {brand}. Customers never pay us anything, so this policy is about
          shop owners&apos; plans.
        </p>
      </Part>

      <Part title="2. Try first">
        <p>
          Every new shop gets free days with all features before paying anything, so you can decide if {brand} is
          right for you.
        </p>
      </Part>

      <Part title="3. Cancelling">
        <p>
          Plans do not renew by themselves, so there is nothing to cancel: if you do not pay again, the plan simply
          ends. Your customers&apos; cards and your customer list stay.
        </p>
      </Part>

      <Part title="4. When you get a full refund">
        <ul>
          <li>You were charged twice for the same plan.</li>
          <li>Money was taken, but your plan did not become active.</li>
          <li>You paid by mistake and tell us within 48 hours, before using the paid days.</li>
        </ul>
      </Part>

      <Part title="5. When there is no refund">
        <p>
          Apart from the cases above, a plan that has started is not refunded, and unused days are not paid back.
          If {brand} ever closes, we refund the unused part of paid plans.
        </p>
      </Part>

      <Part title="6. How to ask">
        <p>
          Write to{" "}
          <a href={`mailto:${email}`} className="font-medium text-stone-900 underline underline-offset-2">{email}</a>{" "}
          or WhatsApp {phone}, with your shop name, mobile number and the payment date. We answer within 2 working
          days.
        </p>
      </Part>

      <Part title="7. How long it takes">
        <p>
          An approved refund goes back to the same card, UPI or bank account you paid with. It usually reaches you
          in 5 to 7 working days, depending on your bank.
        </p>
      </Part>

      <Part title="8. Questions">
        <p>
          See our{" "}
          <Link href="/contact" className="font-medium text-stone-900 underline underline-offset-2">
            Contact page
          </Link>
          .
        </p>
      </Part>
    </LegalPage>
  );
}
