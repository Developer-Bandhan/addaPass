import { GuideLink, GuideList, GuidePage, GuideQuestions, GuideSection, GuideTable } from "@/components/guides/guide-page";
import { CounterPhone } from "@/components/home/mockups";
import { GUIDES, guideMetadata } from "@/lib/guides";

export const metadata = guideMetadata(GUIDES.cafes);

export default function CafesPage() {
  return (
    <GuidePage
      guide={GUIDES.cafes}
      eyebrow="For cafes and coffee shops"
      heading="Digital loyalty card for cafes"
      intro="Your customer scans a QR when they pay. After the number of visits you choose, they get a free coffee. No app to install and no card to carry."
      picture={<CounterPhone className="w-58" shop="Corner Cafe" reward="1 Cappuccino" visits={8} />}
      hasPrices
    >
      <GuideSection title="Why a loyalty card suits a cafe">
        <p>
          Coffee is a habit. Someone who works or studies near you may buy a cup several times a week, but not always
          from you. A card that is already half full is a small reason to walk to your door and not the next one.
        </p>
        <p>
          It also tells you who your regulars are. Most cafes know their faces. Few have a list of names and numbers, or
          notice when a regular stops coming.
        </p>
      </GuideSection>

      <GuideSection title="How many visits for a free coffee?">
        <p>
          Think about how often a regular comes. The card should fill in two to five weeks. If it takes three months,
          people forget it.
        </p>
        <GuideTable
          caption="Visits to ask for, by how often customers come"
          head={["Your regulars come", "Ask for", "Card fills in about"]}
          rows={[
            ["Almost every day", "10 visits", "2 weeks"],
            ["2 or 3 times a week", "8 visits", "3 to 4 weeks"],
            ["Once a week", "5 visits", "5 weeks"],
          ]}
        />
        <p>
          For a longer card, add a small gift on the way, like a cookie at visit 5 and the free coffee at visit 10. The
          first gift comes soon, so people believe in the card.
        </p>
      </GuideSection>

      <GuideSection title="What a free coffee really costs you">
        <p>
          You do not lose the menu price. You lose what the cup costs you to make. In this example a coffee sells for
          ₹120 and the milk, coffee, sugar and cup cost ₹35. Put in your own numbers.
        </p>
        <GuideTable
          caption="Cost of one free coffee compared with sales"
          head={["Free coffee after", "They paid you", "It costs you", "Part of sales"]}
          rows={[
            ["5 visits", "₹600", "₹35", "5.8%"],
            ["8 visits", "₹960", "₹35", "3.6%"],
            ["10 visits", "₹1,200", "₹35", "2.9%"],
          ]}
        />
        <p>
          A flat 10% discount on the same ₹960 would cost you ₹96, and you would give it to people who came only once
          too.
        </p>
      </GuideSection>

      <GuideSection title="Set it up for your cafe">
        <GuideList
          isNumbered
          items={[
            {
              title: "Choose one clear free item",
              text: "“1 Cappuccino” is better than “any drink”. Everyone knows what they will get, and you know the cost.",
            },
            {
              title: "Set the gap between two visits",
              text: "People sit in a cafe for a long time and order again. With a gap of 2 or 3 hours, one long afternoon counts as one visit.",
            },
            {
              title: "Put the QR where people pay",
              text: "Open the counter QR on an old phone or tablet next to the bill. The code changes every 30 seconds, so a photo of it does not work later from home.",
            },
            {
              title: "Tell people once",
              text: "“Scan here, your 8th visit gets a free cappuccino.” The first time they type a name, a number and an OTP. After that it is one scan.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="Fill the quiet hours">
        <p>
          Cafes are often empty between lunch and evening. Send an offer to your customers&apos; phones, for example
          “Cold coffee and a cookie for ₹150, today 2 to 5 pm”. You can send it to everyone, or only to those who have
          not come for some days. There is no SMS cost. It reaches customers who allowed notifications.
        </p>
        <p>
          More ideas are in <GuideLink guide={GUIDES.repeatCustomers}>how to get repeat customers</GuideLink>.
        </p>
      </GuideSection>

      <GuideQuestions
        items={[
          {
            q: "Do my customers need to install an app?",
            a: "No. They scan with the phone camera and the card opens in the browser. It works on Android and iPhone, and it is free for them.",
          },
          {
            q: "Four friends come together. Who gets the visit?",
            a: "Each person who scans with their own phone gets one visit. AddaPass counts visits, not cups or the bill amount, so tell your staff if only paying customers should scan.",
          },
          {
            q: "Do I need to connect it to my billing machine?",
            a: "No. It runs on its own, on any phone or tablet with internet.",
          },
        ]}
      />
    </GuidePage>
  );
}
