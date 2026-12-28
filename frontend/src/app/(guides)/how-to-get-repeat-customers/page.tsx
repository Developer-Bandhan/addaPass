import { GuideLink, GuideList, GuidePage, GuideSection } from "@/components/guides/guide-page";
import { AlertsPreview } from "@/components/home/mockups";
import { GUIDES, guideMetadata } from "@/lib/guides";

export const metadata = guideMetadata(GUIDES.repeatCustomers);

export default function RepeatCustomersPage() {
  return (
    <GuidePage
      guide={GUIDES.repeatCustomers}
      eyebrow="A guide for small food shops"
      heading="How to get repeat customers"
      intro="A new customer has to find you first. An old one already knows the way. Here are 8 simple ways to bring them back. Half of them cost nothing, and you can start today."
      picture={<AlertsPreview />}
    >
      <GuideSection title="First, count how many come back">
        <p>
          For one week, mark every order in a notebook: “N” for a new face, “R” for someone you have seen before. At the
          end of the week you know your number. If 40 of 100 orders are “R”, that is your starting point. Do it again
          after a month to see if anything below has worked.
        </p>
      </GuideSection>

      <GuideSection title="4 things that cost nothing">
        <GuideList
          isNumbered
          items={[
            {
              title: "Make the food taste the same every day",
              text: "People come back for the taste they remember. Write down the recipe and use the same spoon and the same cup, so it does not change when your helper cooks.",
            },
            {
              title: "Keep fixed hours",
              text: "A customer who finds you closed twice may not try a third time. If you close early, put up a board, and keep your hours on Google Maps correct.",
            },
            {
              title: "Remember the usual order",
              text: "“Less sugar, right?” is worth more than a discount. Start with your ten most regular customers.",
            },
            {
              title: "Fix a mistake at once",
              text: "Cold or wrong order? Change it without a discussion. One plate costs less than losing someone who comes every week.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="4 things that cost a little">
        <GuideList
          isNumbered
          start={5}
          items={[
            {
              title: "Reward visits, not the first order",
              text: "A discount for new people brings those who want a discount. A free item after 5 or 8 visits goes only to those who came back.",
            },
            {
              title: "Give a reason for this week",
              text: "One special item on a fixed day, like jhol momo on Friday or ginger chai on rainy evenings. People plan for it.",
            },
            {
              title: "Ask for a number, and use it rarely",
              text: "Ask first, and tell them what you will send. One useful message a week is enough. A message every day gets you blocked.",
            },
            {
              title: "Notice who stopped coming",
              text: "A regular who has been away for two weeks may only need a small reminder. After three months it is much harder.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="What to avoid">
        <p>
          <strong className="font-semibold text-stone-900">A discount every day.</strong> After a month the lower price
          is your normal price, and people wait for the next cut.
        </p>
        <p>
          <strong className="font-semibold text-stone-900">A reward that is too far.</strong> “Free tea after 30 visits”
          excites nobody. Keep the first gift within a few weeks.
        </p>
        <p>
          <strong className="font-semibold text-stone-900">Hidden rules.</strong> If the free item has conditions, write
          them on the board. An argument at the counter costs more than the item.
        </p>
      </GuideSection>

      <GuideSection title="A simple plan for the next 30 days">
        <GuideList
          isNumbered
          items={[
            { title: "Week 1: count", text: "Mark new and returning customers. Fix your hours and your recipe." },
            { title: "Week 2: start one reward", text: "One free item, one number of visits, one line on the board." },
            { title: "Week 3: add a special day", text: "Tell every customer about it when they pay." },
            { title: "Week 4: bring back the missing", text: "Send one friendly message to people who have not come for two weeks. Then count again." },
          ]}
        />
      </GuideSection>

      <GuideSection title="Where AddaPass helps">
        <p>
          You can do all of this with a notebook. AddaPass does the counting part for you: customers scan a QR when they
          pay, the free item comes by itself after the visits you choose, and you see who has not come for some days and
          can send them an offer.
        </p>
        <p>
          See how it works for <GuideLink guide={GUIDES.cafes}>cafes</GuideLink> and{" "}
          <GuideLink guide={GUIDES.momo}>momo stalls</GuideLink>, or compare a{" "}
          <GuideLink guide={GUIDES.paperOrDigital}>paper stamp card with a digital one</GuideLink>.
        </p>
      </GuideSection>
    </GuidePage>
  );
}
