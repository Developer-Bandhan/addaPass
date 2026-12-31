import { z } from 'zod';
import { POSTER_DESIGNS } from '../shops/poster';

/** The lowest and highest value of each rule, so a typo cannot open or break the app. */
export const SETTING_RANGES = {
  otpWrongTries: [1, 5],
  smsPerPhoneDay: [1, 20],
  smsPerDay: [1, 10000],
  ownerLoginDays: [1, 365],
  customerLoginDays: [7, 730],
  ownerLockMinutes: [1, 60],
  offerInboxDays: [1, 90],
} as const;

export type SettingKey = keyof typeof SETTING_RANGES;

const range = ([min, max]: readonly [number, number]) =>
  z.number({ error: `Choose between ${min} and ${max}.` }).int(`Choose between ${min} and ${max}.`)
    .min(min, `Choose between ${min} and ${max}.`).max(max, `Choose between ${min} and ${max}.`);

export const settingsSchema = z.object(
  Object.fromEntries(Object.entries(SETTING_RANGES).map(([key, r]) => [key, range(r)])) as {
    [K in SettingKey]: ReturnType<typeof range>;
  },
);

export const posterParamsSchema = z.object({ design: z.enum(POSTER_DESIGNS) });
export const posterVisibleSchema = z.object({ isVisible: z.boolean() });

export type SettingsInput = z.infer<typeof settingsSchema>;
