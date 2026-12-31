import type { Shop } from "./owner-api";
import { formatDays, visitsText } from "./rewards";

/** The poster designs. The same list is in backend/src/modules/shops/poster.ts. */
export const POSTER_DESIGNS = ["classic", "bold", "bite", "stripe", "royal"] as const;
export type PosterDesign = (typeof POSTER_DESIGNS)[number];

/**
 * Texts on the wall poster that the owner can change, with the longest length that is allowed.
 * The same list is in backend/src/modules/shops/poster.ts.
 */
export const POSTER_TEXTS = {
  shopName: 60,
  offerTop: 40,
  offerMain: 70,
  offerFree: 12,
  about: 160,
  stampsTitle: 50,
  stepsTitle: 50,
  step1Title: 30,
  step1Text: 80,
  step2Title: 30,
  step2Text: 80,
  step3Title: 30,
  step3Text: 80,
  strip: 90,
  visitTitle: 30,
  visitText: 80,
  callTitle: 30,
  callText: 40,
  // Only on the "bold" design
  boldTop: 40,
  boldItem: 60,
  boldBadge: 40,
  boldPill: 60,
  // Only on the "bite" design. It also uses boldItem, offerFree and boldPill.
  biteTop: 40,
  biteLine: 40,
  biteBadgeTop: 16,
  biteBadgeMain: 6,
  biteBadgeEnd: 16,
  biteSide: 14, // also on "stripe"
  // Only on the "stripe" design. It also uses offerFree, boldBadge and about.
  stripeTop: 30,
  stripeMain: 20,
  stripeOffer: 80,
  stripePill: 24,
  // Only on the "royal" design. It also uses boldItem, offerFree and about.
  royalTop: 40,
} as const;

export type PosterText = keyof typeof POSTER_TEXTS;
export type PosterTexts = Record<PosterText, string>;

/** These show the food in a circle, so any photo is fine. On the others the food stands on the poster itself. */
export const hasRoundPhoto = (design: PosterDesign) => design === "bold" || design === "stripe";

export const PHOTO_SIZE = { min: 30, max: 300 };

export interface PosterSettings {
  design: PosterDesign;
  /** Missing: the ready-made text. Empty: not on the poster. */
  texts: Partial<PosterTexts>;
  photoUrl: string | null;
  /** Which part of a wide photo shows: 0 is the left side, 100 the right side. */
  photoX: number;
  /** In percent. 100: the photo just fills its place. */
  photoSize: number;
}

export const READY_POSTER: PosterSettings = {
  design: "classic",
  texts: {},
  photoUrl: null,
  photoX: 50,
  photoSize: 100,
};

/** The ready-made texts. They follow the shop's name, free item and number of visits. */
export function readyTexts(shop: Shop): PosterTexts {
  const visits = shop.visitsRequired;
  const inDays = shop.rewardDays ? ` in ${formatDays(shop.rewardDays)}` : "";
  const food = foodWord(shop.rewardText);
  return {
    shopName: shop.name,
    offerTop: `Come ${visits} times`,
    offerMain: `Get ${shop.rewardText}`,
    offerFree: "Free!",
    about: "Fill your loyalty card with every visit and claim your free item. Made with love.",
    stampsTitle: `Your ${visits}-Stamp Reward Track:`,
    stepsTitle: "How It Works:",
    step1Title: "Pay",
    step1Text: "Buy something at our shop",
    step2Title: "Scan",
    step2Text: "Scan the counter QR with your phone",
    step3Title: "Collect visits",
    step3Text:
      shop.extraRewards.length > 0
        ? `Gifts on the way, and your item is free at ${visitsText(shop)}!`
        : `Get ${visitsText(shop)} and your item is free!`,
    strip: "👉 Ask for the QR code at the counter. No app download needed! 👈",
    visitTitle: "Visit us:",
    visitText: shop.name,
    callTitle: "Call us:",
    callText: shop.phone ? `+91 ${shop.phone}` : "",
    boldTop: `Come ${visits} times, get`,
    boldItem: shop.rewardText,
    boldBadge: inDays ? visitsText(shop) : `After ${visits} visits`,
    boldPill: "Scan the QR at the counter!",
    biteTop: "Come back & get",
    biteLine: inDays ? `Within ${formatDays(shop.rewardDays!)}.` : "It's on us.",
    biteBadgeTop: "After",
    biteBadgeMain: String(visits),
    biteBadgeEnd: "visits",
    biteSide: food ?? "Yummy",
    stripeTop: "Are you",
    stripeMain: "Hungry?",
    stripeOffer: `Get ${shop.rewardText} free!`,
    stripePill: "Scan & collect",
    royalTop: `Come ${visits} times${inDays} and get`,
  };
}

/** The name of the food in one word: "Biryani" for "Chicken Biryani with raita". */
function foodWord(rewardText: string): string | undefined {
  const [food] = rewardText.split(/\s+(?:with|and|or)\s+|[&,+(/]/i);
  const word = food.split(/\s+/).findLast((w) => /^\p{L}{3,}$/u.test(w));
  return word && word.length <= POSTER_TEXTS.biteSide ? word : undefined;
}

/** Keeps only the owner's own words, so the other texts still follow the shop. */
export function withText(
  poster: PosterSettings,
  key: PosterText,
  value: string,
  ready: PosterTexts,
): PosterSettings {
  const texts = { ...poster.texts };
  if (value === ready[key]) delete texts[key];
  else texts[key] = value;
  return { ...poster, texts };
}

/** The ready-made picture for this shop: the momo photo, a cup, or a covered plate for all other food. */
export function foodKind(shop: Shop): "momo" | "coffee" | "meal" {
  const words = `${shop.rewardText} ${shop.name}`;
  if (/momo/i.test(words)) return "momo";
  return /\b(tea|chai|cha|coffee)\b/i.test(words) ? "coffee" : "meal";
}

interface Space {
  /** In cqw, like the size that comes back */
  width: number;
  height: number;
  /** Width of a capital letter of this font, compared to its size */
  letter: number;
  /** The same for spaces, "I", "1" and marks. Left out: as wide as a letter. */
  thin?: number;
  /** Line height, compared to the size */
  line?: number;
  maxSize: number;
}

/** Breaks a headline into the lines that let its letters be as big as possible, and as few as that allows. */
export function fitLines(text: string, space: Space): { lines: string[]; size: number } {
  const words = text.trim().split(/\s+/);
  const thin = space.thin ?? space.letter;
  const widthOf = (line: string) =>
    [...line].reduce((sum, sign) => sum + (/[\sIi1!.,'-]/.test(sign) ? thin : space.letter), 0);
  let best = { lines: [""], size: 0 };
  for (let limit = Math.max(...words.map((w) => w.length)); ; limit++) {
    const lines: string[] = [];
    for (const word of words) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + 1 + word.length <= limit) {
        lines[lines.length - 1] = `${last} ${word}`;
      } else lines.push(word);
    }
    const longest = Math.max(space.letter, ...lines.map(widthOf));
    const size = Math.min(
      space.maxSize,
      space.width / longest,
      space.height / (lines.length * (space.line ?? 1.02)),
    );
    if (size >= best.size) best = { lines, size };
    if (lines.length === 1) return best;
  }
}
