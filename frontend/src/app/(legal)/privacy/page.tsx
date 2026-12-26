import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Part } from "@/components/legal/legal-page";
import { BUSINESS } from "@/lib/business";

export const metadata: Metadata = {
  title: "Privacy Policy · AddaPass",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  const { brand, owner, email } = BUSINESS;
  return (
    <LegalPage title="Privacy Policy" updated="27 December 2026">
      <Part title="1. In short">
        <p>
          We collect only what {brand} needs to work: mostly names, mobile numbers and visits. We do not sell your
          data, and we show no ads. {brand} is run by {owner}, who is responsible for your data.
        </p>
      </Part>

      <Part title="2. What we collect">
        <ul>
          <li>
            <strong>Shop owners:</strong> name, mobile number, shop name, address, map link, logo, the free item
            and the offers you send.
          </li>
          <li>
            <strong>Customers:</strong> name, mobile number, the shops you joined, your visits and free items.
          </li>
          <li>
            <strong>Location:</strong> some shops have a printed QR. When you send a visit there, we ask your
            phone where it is, only to check that you are at the shop. We do not save it. Of a shop that uses
            this, we save where the shop is.
          </li>
          <li>
            <strong>Payments by shop owners:</strong> the amount, the date and Razorpay&apos;s payment number. Your
            card, UPI or bank details go to Razorpay, not to us.
          </li>
          <li>
            <strong>Notifications:</strong> if you allow them, the address your browser gives us to send them.
          </li>
          <li>
            <strong>Feedback:</strong> what you write to us, the page you were on and your browser type.
          </li>
          <li>
            <strong>Page traffic:</strong> which type of page was opened, on which day, and any supported share
            tag. We store a random ID in your browser to estimate repeat visits. Traffic records are separate
            from your account and contain no names, phone numbers, or private links.
          </li>
          <li>
            <strong>Technical:</strong> your IP address, to stop abuse such as too many login tries, and cookies
            that keep you logged in.
          </li>
        </ul>
      </Part>

      <Part title="3. How we use it">
        <ul>
          <li>To log you in with a one-time code by SMS.</li>
          <li>To count visits, show cards and give free items.</li>
          <li>To send the notifications you allowed: offers from shops you joined, and reward alerts.</li>
          <li>To take payments for plans, and to help when something goes wrong.</li>
          <li>To see which pages and shared links people use. Only the site admin can see the totals.</li>
          <li>To keep {brand} safe and to make it better.</li>
        </ul>
      </Part>

      <Part title="4. Who can see it">
        <ul>
          <li>
            <strong>The shops you joined</strong> see your name, mobile number and visits at their shop, so they
            can give your rewards and contact you. They do not see your visits at other shops.
          </li>
          <li>
            <strong>Services that help us run {brand}:</strong> Amazon Web Services (servers in Mumbai, India), our
            SMS company (to send login codes), Razorpay (payments) and your browser&apos;s push service
            (notifications). They get only what they need for that job.
          </li>
          <li>
            <strong>The law:</strong> when a court or government asks in a lawful way.
          </li>
        </ul>
        <p>We never sell your data and never share it for advertising.</p>
      </Part>

      <Part title="5. Where and how long we keep it">
        <p>
          Your data is stored in India. We keep it while your account is in use. When you ask us to delete your
          account, we delete or anonymise your data within 30 days, except what the law asks us to keep, such as
          payment records.
        </p>
      </Part>

      <Part title="6. Your choices and rights">
        <ul>
          <li>You can turn notifications off in your browser, or mute a shop, at any time.</li>
          <li>Clearing site data resets the browser ID used for page traffic.</li>
          <li>You can ask to see, correct or delete your data.</li>
          <li>
            Write to us at <a href={`mailto:${email}`} className="font-medium text-stone-900 underline underline-offset-2">{email}</a>.
            We answer within 7 days.
          </li>
        </ul>
      </Part>

      <Part title="7. Cookies">
        <p>
          We use cookies only to keep you logged in and to keep the service safe. No advertising or tracking
          cookies.
        </p>
      </Part>

      <Part title="8. Safety">
        <p>
          We use HTTPS, store login tokens and codes only as hashes, and limit who can see what. No system is
          perfect; if something goes wrong, we will tell the people affected.
        </p>
      </Part>

      <Part title="9. Children">
        <p>{brand} is not meant for children under 18 without a parent.</p>
      </Part>

      <Part title="10. Changes">
        <p>We may update this policy. The date at the top shows the last change.</p>
      </Part>

      <Part title="11. Contact and grievances">
        <p>
          For any question or complaint about your data, contact {owner} at{" "}
          <a href={`mailto:${email}`} className="font-medium text-stone-900 underline underline-offset-2">{email}</a>,
          or see our{" "}
          <Link href="/contact" className="font-medium text-stone-900 underline underline-offset-2">
            Contact page
          </Link>
          .
        </p>
      </Part>
    </LegalPage>
  );
}
