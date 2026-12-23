import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Part } from "@/components/legal/legal-page";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Terms of Service · AddaPass",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  const { brand, owner, city, state, website } = BUSINESS;
  return (
    <LegalPage title="Terms of Service">
      <Part title="1. Who we are">
        <p>
          {brand} ({website}) is run by {owner}, {city}, {state}, India (&quot;we&quot;, &quot;us&quot;). By using{" "}
          {brand} you agree to these terms. If you do not agree, please do not use it.
        </p>
      </Part>

      <Part title="2. What AddaPass does">
        <p>
          {brand} is a digital loyalty card for shops. A customer scans a QR code at the shop&apos;s counter, the
          visit is counted on their card, and after the number of visits the shop chose, they get the free item the
          shop offers. Shops can also send offers to their customers as notifications.
        </p>
        <ul>
          <li>
            <strong>Shop owners</strong> pay for {brand} with a plan (see below).
          </li>
          <li>
            <strong>Customers</strong> use {brand} for free.
          </li>
        </ul>
      </Part>

      <Part title="3. Your account">
        <ul>
          <li>You log in with your mobile number and a one-time code (OTP) sent by SMS.</li>
          <li>Give your real name and a mobile number that belongs to you.</li>
          <li>Keep your phone safe. Everything done from your logged-in account is your responsibility.</li>
          <li>Tell us at once if you think someone else is using your account.</li>
        </ul>
      </Part>

      <Part title="4. Plans and payment (shop owners)">
        <ul>
          <li>
            A new shop gets free days to try everything. The number of free days and the prices are shown on our{" "}
            <Link href="/#price" className="font-medium text-stone-900 underline underline-offset-2">
              website
            </Link>{" "}
            and on the Plan page in the app, in Indian rupees.
          </li>
          <li>
            You pay for a plan in advance for the months shown. Payments are processed by Razorpay; we do not see
            or store your card, UPI or bank details.
          </li>
          <li>Plans do not renew by themselves. You choose when to pay again.</li>
          <li>
            When a plan ends, everything keeps working for a few more days. After that, counting visits, adding new
            customers and sending offers stop until you pay. Your customers&apos; cards, free items they have
            already earned and your customer list stay.
          </li>
          <li>
            We may change prices. A change does not affect a plan you have already paid for, and we show new prices
            before you pay.
          </li>
          <li>
            Refunds are explained in our{" "}
            <Link href="/refund" className="font-medium text-stone-900 underline underline-offset-2">
              Refund Policy
            </Link>
            .
          </li>
        </ul>
      </Part>

      <Part title="5. Rules for shop owners">
        <ul>
          <li>
            The free item and the offers are your promise to your customers. Give what you promised; {brand} is
            not part of that promise.
          </li>
          <li>
            You see your customers&apos; names, mobile numbers and visits. Use them only for your own shop, keep
            them private, and do not sell or share them.
          </li>
          <li>Send only true and lawful offers. No spam, and nothing misleading or offensive.</li>
          <li>Do not add visits that did not happen, and do not try to break or misuse the service.</li>
        </ul>
      </Part>

      <Part title="6. Rules for customers">
        <ul>
          <li>Scan only when you really visit and pay at the shop.</li>
          <li>Each free item can be taken once. Do not try to use a card or a ticket that is not yours.</li>
          <li>
            Offers and free items are given by the shop. Questions about them are for the shop, though we are
            happy to help.
          </li>
        </ul>
      </Part>

      <Part title="7. Stopping an account">
        <p>
          You can stop using {brand} at any time. We may stop or limit an account that breaks these terms, misuses
          the service, or harms other people, and we will tell you why when we can.
        </p>
      </Part>

      <Part title="8. Our service">
        <p>
          We work to keep {brand} running and your data safe, but we cannot promise it will never stop or have
          mistakes. We may change, add or remove features. If we ever close {brand}, we will tell shop owners in
          advance and refund the unused part of paid plans.
        </p>
      </Part>

      <Part title="9. Limits of our liability">
        <p>
          As far as the law allows, we are not responsible for indirect losses, such as lost business or profit.
          Our total responsibility to a shop owner is limited to what they paid us in the last 3 months.
        </p>
      </Part>

      <Part title="10. Changes to these terms">
        <p>
          We may update these terms. The date at the top shows the last change. If a change is important, we will
          tell shop owners in the app before it starts.
        </p>
      </Part>

      <Part title="11. Law">
        <p>
          These terms follow the laws of India. Any dispute goes to the courts of {city}, {state}.
        </p>
      </Part>

      <Part title="12. Contact">
        <p>
          Questions? See our{" "}
          <Link href="/contact" className="font-medium text-stone-900 underline underline-offset-2">
            Contact page
          </Link>
          .
        </p>
      </Part>
    </LegalPage>
  );
}
