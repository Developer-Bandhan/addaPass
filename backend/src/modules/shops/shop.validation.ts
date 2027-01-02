import { z } from 'zod';
import {
  DEFAULT_VISITS_REQUIRED,
  DEFAULT_VISIT_GAP_MINUTES,
  MAX_REWARD_DAYS,
  MAX_VISITS_REQUIRED,
  MAX_VISIT_GAP_MINUTES,
  MAX_VISIT_RADIUS,
  MIN_VISITS_REQUIRED,
  MIN_VISIT_GAP_MINUTES,
} from '../../config/constants';
import { phoneSchema } from '../../utils/phone';
import { uploadUrlPattern } from '../uploads/upload.service';
import { MAX_EXTRA_REWARDS } from '../visits/reward-steps';
import { PHOTO_SIZE, POSTER_DESIGNS, POSTER_TEXTS, type PosterText } from './poster';
import { REDEEM_MODES, VISIT_MODES } from './shop.model';
import { socialLinksSchema } from './social-links';

const visitsMessage = `Choose between ${MIN_VISITS_REQUIRED} and ${MAX_VISITS_REQUIRED} visits.`;
const gapMessage = `Choose between ${MIN_VISIT_GAP_MINUTES} and ${MAX_VISIT_GAP_MINUTES} minutes.`;

const daysMessage = `Choose between 1 and ${MAX_REWARD_DAYS} days, or no limit.`;

const radiusMessage = `Enter a whole number from 1 to ${MAX_VISIT_RADIUS} metres.`;

const billMessage = 'Enter an amount from ₹1 to ₹1,00,000, without paise.';

/** How one branch counts visits. The first branch has them on the shop. */
export const visitFields = {
  visitMode: z.enum(VISIT_MODES),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  visitRadius: z.number(radiusMessage).int(radiusMessage).min(1, radiusMessage).max(MAX_VISIT_RADIUS, radiusMessage),
};

const fields = {
  name: z.string().trim().min(1, 'Enter the shop name.').max(100, 'Shop name is too long.'),
  logoUrl: z.string().regex(uploadUrlPattern, 'Please upload the logo again.').nullable(),
  rewardImageUrl: z.string().regex(uploadUrlPattern, 'Please upload the picture again.').nullable(),
  phone: phoneSchema,
  // http(s) only: this becomes a link on the customer's card.
  mapsUrl: z
    .url({ protocol: /^https?$/, error: 'Paste the full link, starting with https://' })
    .max(1000, 'This link is too long.')
    .nullable(),
  socialLinks: socialLinksSchema,
  rewardText: z.string().trim().min(1, 'Enter the free item.').max(60, 'Please make this shorter.'),
  visitsRequired: z
    .number(visitsMessage)
    .int(visitsMessage)
    .min(MIN_VISITS_REQUIRED, visitsMessage)
    .max(MAX_VISITS_REQUIRED, visitsMessage),
  extraRewards: z
    .array(
      z.object({
        visits: z
          .number('Choose the visits for each gift.')
          .int()
          .min(1, 'Choose the visits for each gift.')
          .max(MAX_VISITS_REQUIRED - 1, 'Choose the visits for each gift.'),
        text: z.string().trim().min(1, 'Enter each gift.').max(60, 'Please make this shorter.'),
        imageUrl: z.string().regex(uploadUrlPattern, 'Please upload the picture again.').nullish(),
      }),
    )
    .max(MAX_EXTRA_REWARDS, `You can add up to ${MAX_EXTRA_REWARDS + 1} rewards.`),
  rewardDays: z.number(daysMessage).int(daysMessage).min(1, daysMessage).max(MAX_REWARD_DAYS, daysMessage).nullable(),
  visitGapMinutes: z
    .number(gapMessage)
    .int(gapMessage)
    .min(MIN_VISIT_GAP_MINUTES, gapMessage)
    .max(MAX_VISIT_GAP_MINUTES, gapMessage),
};

export const createShopSchema = z.object({
  ...fields,
  logoUrl: fields.logoUrl.default(null),
  rewardImageUrl: fields.rewardImageUrl.default(null),
  mapsUrl: fields.mapsUrl.default(null),
  socialLinks: fields.socialLinks.default({}),
  visitsRequired: fields.visitsRequired.default(DEFAULT_VISITS_REQUIRED),
  extraRewards: fields.extraRewards.default([]),
  rewardDays: fields.rewardDays.default(null),
  visitGapMinutes: fields.visitGapMinutes.default(DEFAULT_VISIT_GAP_MINUTES),
});

const posterText = (max: number) =>
  z.string().trim().max(max, `A text on the poster is too long (${max} letters at most).`).optional();

const posterSchema = z.object({
  design: z.enum(POSTER_DESIGNS).default('classic'),
  texts: z.object(
    Object.fromEntries(
      Object.entries(POSTER_TEXTS).map(([key, max]) => [key, posterText(max)]),
    ) as Record<PosterText, ReturnType<typeof posterText>>,
  ),
  photoUrl: z.string().regex(uploadUrlPattern, 'Please upload the photo again.').nullable(),
  photoX: z.number().int().min(0).max(100),
  photoSize: z.number().int().min(PHOTO_SIZE.min).max(PHOTO_SIZE.max).default(100),
});

export const updateShopSchema = z
  .object({
    ...fields,
    redeemMode: z.enum(REDEEM_MODES),
    ...visitFields,
    minBill: z.number(billMessage).int(billMessage).min(1, billMessage).max(100_000, billMessage).nullable(),
    poster: posterSchema.nullable(),
  })
  .partial();

export const shopIdSchema = z.object({ shopId: z.uuid() });

export type CreateShopInput = z.infer<typeof createShopSchema>;
export type UpdateShopInput = z.infer<typeof updateShopSchema>;
