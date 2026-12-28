import type { Metadata } from "next";

export type Guide = {
  path: string;
  /** The words on links to this page */
  label: string;
  /** Google's heading, about 60 characters at most */
  title: string;
  /** The text under it on Google, about 155 characters at most */
  description: string;
};

/**
 * Public pages for shop owners who search Google without knowing AddaPass. Each one answers one
 * search with its own text: never copy a page and only change the kind of shop.
 * A new page must also be added in lib/analytics.ts and the backend's analytics.routes.ts.
 */
export const GUIDES = {
  cafes: {
    path: "/loyalty-card-for-cafes",
    label: "Loyalty card for cafes",
    title: "Digital Loyalty Card for Cafes in India | AddaPass",
    description:
      "Give cafe customers a free coffee after a few visits. How many visits to ask for, what a free coffee costs you, and how to run it with one QR.",
  },
  restaurants: {
    path: "/loyalty-card-for-restaurants",
    label: "Loyalty card for restaurants",
    title: "Digital Loyalty Card for Restaurants in India | AddaPass",
    description:
      "Bring restaurant guests back with a free dish after a few visits. What it costs, rules for small and big bills, and how to run it at the billing counter.",
  },
  momo: {
    path: "/loyalty-card-for-momo-stalls",
    label: "Loyalty card for momo stalls",
    title: "Digital Loyalty Card for Momo Stalls | AddaPass",
    description:
      "Turn evening crowds into regulars. Plan a free plate offer for your momo stall, see what it costs, and count visits with a QR even in the rush.",
  },
  paperOrDigital: {
    path: "/paper-stamp-card-vs-digital",
    label: "Paper stamp card or digital?",
    title: "Paper Stamp Card vs Digital Loyalty Card | AddaPass",
    description:
      "An honest comparison for small food shops: cost, lost cards, fake stamps, customer list and speed. See when paper is enough and when digital is better.",
  },
  repeatCustomers: {
    path: "/how-to-get-repeat-customers",
    label: "How to get repeat customers",
    title: "How to Get Repeat Customers for a Small Food Shop",
    description:
      "8 simple ways to bring customers back to your tea stall, cafe or snack shop, without big discounts or ads. Start with the ones that cost nothing.",
  },
} satisfies Record<string, Guide>;

export function guideMetadata({ path, title, description }: Guide): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      siteName: "AddaPass",
      url: path,
      title,
      description,
      images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "AddaPass" }],
    },
    twitter: { card: "summary" },
  };
}
