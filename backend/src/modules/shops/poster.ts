/** The poster designs. The same list is in frontend/src/lib/poster.ts. */
export const POSTER_DESIGNS = ['classic', 'bold', 'bite', 'stripe', 'royal'] as const;
export type PosterDesign = (typeof POSTER_DESIGNS)[number];

/**
 * Texts on the wall poster that the owner can change, with the longest length that is allowed.
 * The same list is in frontend/src/lib/poster.ts.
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

export const PHOTO_SIZE = { min: 30, max: 300 } as const;

export interface PosterSettings {
  design: PosterDesign;
  /** Missing: the ready-made text. Empty: not on the poster. */
  texts: Partial<Record<PosterText, string>>;
  photoUrl: string | null;
  /** Which part of a wide photo shows: 0 is the left side, 100 the right side. */
  photoX: number;
  /** In percent. 100: the photo just fills its place. */
  photoSize: number;
}
