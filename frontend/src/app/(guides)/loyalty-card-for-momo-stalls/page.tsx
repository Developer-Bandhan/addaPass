import { GuideLink, GuideList, GuidePage, GuideQuestions, GuideSection, GuideTable } from "@/components/guides/guide-page";
import { CounterPhone } from "@/components/home/mockups";
import { GUIDES, guideMetadata } from "@/lib/guides";

export const metadata = guideMetadata(GUIDES.momo);

export default function MomoStallsPage() {
  return (
    <GuidePage
      guide={GUIDES.momo}
      eyebrow="For momo stalls and snack counters"
      heading="A loyalty card for your momo stall"
      intro="There may be three more momo stalls on your road. Give people a reason to stop at yours: scan at every visit, and a free plate when the card is full."
      picture={<CounterPhone className="w-58" visits={8} />}
      hasPrices
    >
      <GuideSection title="The problem on a busy food street">
        <p>
          In the evening people stop where the line is short. Your momos may be better, but a hungry customer does not
          always wait or remember. If they already have 6 of 8 visits with you, the free plate is close, and that is
          worth two minutes in your line.
        </p>
      </GuideSection>

      <GuideSection title="Can a small stall afford a free plate?">
        <p>
          Work it out with your own cost, not your selling price. In this example a plate sells for ₹60 and the filling,
          flour, chutney, gas and plate cost ₹25.
        </p>
        <GuideTable
          caption="Cost of one free momo plate compared with sales"
          head={["Free plate after", "They paid you", "It costs you", "Part of sales"]}
          rows={[
            ["5 visits", "₹300", "₹25", "8.3%"],
            ["8 visits", "₹480", "₹25", "5.2%"],
            ["10 visits", "₹600", "₹25", "4.2%"],
          ]}
        />
        <p>
          If your profit on a plate is small, do not start with 5 visits. Ask for 8, or keep 5 and give a half plate.
        </p>
      </GuideSection>

      <GuideSection title="Three offers that are easy to explain">
        <GuideList
          items={[
            {
              title: "Simple: free plate at visit 8",
              text: "One line on the board, nothing to remember. The best one to start with.",
            },
            {
              title: "Two gifts: half plate at visit 4, full plate at visit 10",
              text: "The first gift comes fast, so new customers see that the offer is real.",
            },
            {
              title: "Try something new: free fried or tandoori momo",
              text: "Regulars who always take steamed taste your costlier plate, and some will buy it next time.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="How to run it in the evening rush">
        <GuideList
          isNumbered
          items={[
            {
              title: "Keep the QR on the customer's side",
              text: "Use an old phone on a stand, away from steam and oil, with a charger or power bank. It needs mobile internet.",
            },
            {
              title: "Let new people join while the momos steam",
              text: "The first scan asks for a name, a number and an OTP. Those minutes of waiting are the right time. From the next visit it is only a scan.",
            },
            {
              title: "Your helper can run it",
              text: "The counter phone works without your login, so your helper cannot open your customer list from it.",
            },
            {
              title: "Give the free plate only once",
              text: "The customer shows a ticket on their phone. Scan it, or tap “Item given”. After that the ticket is finished.",
            },
          ]}
        />
      </GuideSection>

      <GuideSection title="Rain, summer and other slow days">
        <p>
          Hot momos sell themselves in winter. In May they do not. With a list of your customers you can send a message
          to their phones on a slow day, like “Raining? Hot jhol momo is ready till 10 pm”. It has no SMS cost, and it
          reaches the people who allowed notifications.
        </p>
        <p>
          You can also turn on a “We miss you” message once. It goes by itself to a customer who has not come for 7, 14,
          21 or 30 days.
        </p>
      </GuideSection>

      <GuideQuestions
        items={[
          {
            q: "Can someone scan again and again in one evening?",
            a: "No. You set a gap between two visits, 30 minutes if you do not change it. A second scan before that is not counted.",
          },
          {
            q: "Can they send the QR photo to a friend?",
            a: "It will not help the friend. The code on your counter changes every 30 seconds and an old one stops working after about a minute.",
          },
          {
            q: "I have no computer. Is that a problem?",
            a: "No. You set up the shop, see customers and send offers from your own phone.",
          },
        ]}
      />
      <p className="text-base text-stone-700">
        Using paper cards today? Read <GuideLink guide={GUIDES.paperOrDigital}>paper stamp card or digital</GuideLink>{" "}
        first.
      </p>
    </GuidePage>
  );
}
