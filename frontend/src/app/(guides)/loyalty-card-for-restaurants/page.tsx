import { GuideLink, GuideList, GuidePage, GuideQuestions, GuideSection, GuideTable } from "@/components/guides/guide-page";
import { CounterPhone } from "@/components/home/mockups";
import { GUIDES, guideMetadata } from "@/lib/guides";

export const metadata = guideMetadata(GUIDES.restaurants);

export default function RestaurantsPage() {
  return (
    <GuidePage
      guide={GUIDES.restaurants}
      eyebrow="For restaurants, dhabas and biryani shops"
      heading="Digital loyalty card for restaurants"
      intro="Guests scan a QR when they pay the bill. After a few visits they get a free dish that you choose. You get a list of your guests and a way to call them back."
      picture={<CounterPhone className="w-58" shop="Spice Kitchen" reward="1 Chicken Tikka" visits={5} />}
      hasPrices
    >
      <GuideSection title="Good food, but the guest does not return">
        <p>
          A family enjoys dinner with you and says they will come again. Next weekend they open a food app, see ten other
          places and forget. You have no number to call and no way to remind them.
        </p>
        <p>
          A loyalty card changes two things. The guest has a reason to choose you again, and you know who they are: name,
          number and the last time they came.
        </p>
      </GuideSection>

      <GuideSection title="Keep the card short">
        <p>
          People drink tea every day, but they eat out a few times a month. A card with 10 visits can take half a year.
          For most restaurants 4 or 5 visits is enough.
        </p>
        <p>
          You can also add a small gift early, like a free cold drink at visit 2 and a free starter at visit 5. The second
          visit is the hardest one to get, so a gift there helps most.
        </p>
      </GuideSection>

      <GuideSection title="Give a dish, not a discount">
        <p>
          A free dish feels like a treat, and it costs you only what it takes to cook. In this example an average bill is
          ₹600, and a starter that sells for ₹180 costs you ₹60 to make. Put in your own numbers.
        </p>
        <GuideTable
          caption="Cost of a free starter compared with 10% off every bill"
          head={["Free starter after", "They paid you", "Starter costs you", "10% off would cost"]}
          rows={[
            ["4 visits", "₹2,400", "₹60", "₹240"],
            ["5 visits", "₹3,000", "₹60", "₹300"],
            ["6 visits", "₹3,600", "₹60", "₹360"],
          ]}
        />
        <p>
          Guests rarely come only for the free starter. They order a main course with it, so that visit also earns money.
        </p>
      </GuideSection>

      <GuideSection title="Small bill, big bill: set one clear rule">
        <p>
          AddaPass counts visits, not rupees, so a ₹600 dinner and a ₹2,000 dinner are both one visit. That is simple
          for guests. Decide these three things first and write them on the board:
        </p>
        <GuideList
          items={[
            {
              title: "A smallest bill",
              text: "Set an amount, like ₹500, in Settings. The QR then stays hidden until your cashier checks the bill and taps “Bill is ₹500 or more”.",
            },
            {
              title: "One scan for one bill",
              text: "When six people eat together, the person who pays scans. With a smallest bill set, each QR works for one phone only.",
            },
            {
              title: "Dine-in, takeaway or both",
              text: "Takeaway guests can scan at the counter too. For orders from delivery apps there is nobody at your counter to scan.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="How it works at the billing counter">
        <GuideList
          isNumbered
          items={[
            {
              title: "Keep the QR with the cashier",
              text: "Any old phone or tablet with internet can show it. An old QR stops working by itself, so a photo of it does not help anyone later.",
            },
            {
              title: "The guest scans while paying",
              text: "The first time they type a name, a number and an OTP. From the next visit it is one scan. There is no app to install.",
            },
            {
              title: "Set a gap of a few hours",
              text: "Then a second scan on the same evening is not counted. You can choose any gap up to 24 hours.",
            },
            {
              title: "Give the free dish once",
              text: "A full card gives a ticket on the guest's phone. Tell your staff to check it before the dish goes to the kitchen. A used ticket does not work again.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="Fill tables from Monday to Thursday">
        <p>
          Weekends fill up by themselves. Send an offer for the empty days, like “Tuesday dinner: free dessert with any
          main course”. Send it to all guests, or only to those who have not come for some days. There is no SMS cost. It
          reaches guests who allowed notifications.
        </p>
        <p>
          For ideas that need no app at all, read{" "}
          <GuideLink guide={GUIDES.repeatCustomers}>how to get repeat customers</GuideLink>.
        </p>
      </GuideSection>

      <GuideSection title="When AddaPass is not the right choice">
        <p>It is made for a restaurant with a simple offer. Today it does not have:</p>
        <ul className="list-disc space-y-1.5 pl-6">
          <li>points for every rupee spent</li>
          <li>a connection to your billing software</li>
        </ul>
        <p>If you cannot work without these, a bigger loyalty system will suit you better.</p>
      </GuideSection>

      <GuideQuestions
        items={[
          {
            q: "Can my cashier run it without seeing my guest list?",
            a: "Yes. The counter phone shows the QR without your login. The guest list opens only with your own number and OTP.",
          },
          {
            q: "Can I change the free dish later?",
            a: "Yes, you can edit it from your phone. Change it rarely, because guests are collecting visits for the dish they saw.",
          },
          {
            q: "I have more than one branch. Do guests need a card for each?",
            a: "No. One card works in all your branches. Each branch has its own counter QR, and your report shows the visits of each branch. The price depends on the number of branches.",
          },
          {
            q: "What does it cost my guests?",
            a: "Nothing. Only the restaurant pays a monthly fee.",
          },
        ]}
      />
      <p className="text-base text-stone-700">
        Do you mostly sell coffee and snacks? See the page for <GuideLink guide={GUIDES.cafes}>cafes</GuideLink>.
      </p>
    </GuidePage>
  );
}
