import { GuideLink, GuideList, GuidePage, GuideQuestions, GuideSection, GuideTable } from "@/components/guides/guide-page";
import { CustomerPhone } from "@/components/home/mockups";
import { GUIDES, guideMetadata } from "@/lib/guides";

export const metadata = guideMetadata(GUIDES.paperOrDigital);

export default function PaperOrDigitalPage() {
  return (
    <GuidePage
      guide={GUIDES.paperOrDigital}
      eyebrow="Which one is right for your shop?"
      heading="Paper stamp card or digital loyalty card?"
      intro="Both do the same job: come a few times, get something free. We make a digital one, but paper is still the better choice for some shops. Here is how to decide."
      picture={<CustomerPhone />}
      hasPrices
    >
      <GuideSection title="The short answer">
        <p>
          <strong className="font-semibold text-stone-900">Choose paper</strong> if you have few regulars, no internet at
          the counter, or only want to test the idea this month.
        </p>
        <p>
          <strong className="font-semibold text-stone-900">Choose digital</strong> if customers lose their cards, if you
          worry about fake stamps, or if you want to know who your customers are and bring them back.
        </p>
      </GuideSection>

      <GuideSection title="Side by side">
        <GuideTable
          caption="Paper stamp card and digital card compared"
          head={["", "Paper card", "Digital card (AddaPass)"]}
          rows={[
            ["Cost", "Printing, again each time cards run out", "A monthly fee, no printing"],
            ["To join", "Take a card, nothing to type", "Name, number and OTP, only the first time"],
            ["Each visit", "Staff find the stamp and mark the card", "The customer scans a QR"],
            ["Forgot the card", "Often a new card, or no stamp", "It is on their phone"],
            ["Lost the card or phone", "All stamps are gone", "Log in with the same number, visits are there"],
            ["Fake stamps", "A similar stamp or pen mark can pass", "The QR changes every 30 seconds"],
            ["Customer list", "None", "Names, numbers and last visit"],
            ["Bring people back", "Not possible", "Offers and reminders on the phone"],
            ["Without internet", "Works", "Does not work"],
            ["Customer without a smartphone", "Works", "Does not work"],
          ]}
        />
      </GuideSection>

      <GuideSection title="The cost people forget with paper">
        <p>
          The printing is cheap. The bigger cost is that you cannot see anything. You do not know how many cards are in
          use, how many people stopped at two stamps, or if the offer brings anyone back at all.
        </p>
        <p>
          Lost cards matter too. A customer who loses a card with 6 stamps does not feel like starting again from zero.
          The offer that should bring them back has now disappointed them.
        </p>
      </GuideSection>

      <GuideSection title="The cost people forget with digital">
        <p>
          The first scan takes longer than handing over a card, because the customer types a number and an OTP. Some
          people do not want to share their number, and that is their choice. Your counter also needs a charged phone
          with internet.
        </p>
        <p>And there is a fee every month, so it must bring back enough visits to pay for itself. A quick check:</p>
        <p className="rounded-2xl bg-[#efe2cf] p-5 font-semibold text-[#2a1a12]">
          Monthly fee ÷ your profit on one order = extra orders you need in a month
        </p>
        <p>If that number looks hard to reach for your shop, stay with paper for now.</p>
      </GuideSection>

      <GuideSection title="How to move from paper to digital">
        <GuideList
          isNumbered
          items={[
            { title: "Keep the same offer", text: "Same free item, same number of visits. Only the card changes, so there is nothing new to explain." },
            { title: "Stop giving new paper cards", text: "New customers scan the QR from the first day." },
            {
              title: "Move the old stamps",
              text: "When a regular shows a paper card, let them join, then add their old stamps by hand from your customer list, one at a time. Keep the paper card so it is not used twice.",
            },
            { title: "Choose a last date for paper", text: "One month is fair. Write the date at the counter, and honour every full card until then." },
          ]}
        />
      </GuideSection>

      <GuideQuestions
        items={[
          {
            q: "Can I use both together?",
            a: "For a short time while you move, yes. For longer it gets confusing, because one person can fill two cards for the same visits.",
          },
          {
            q: "Is the customer's number safe?",
            a: "Each owner sees only their own shop's customers, and customer data is never sold.",
          },
        ]}
      />
      <p className="text-base text-stone-700">
        See an example with numbers for <GuideLink guide={GUIDES.cafes}>cafes</GuideLink> or{" "}
        <GuideLink guide={GUIDES.momo}>momo stalls</GuideLink>.
      </p>
    </GuidePage>
  );
}
