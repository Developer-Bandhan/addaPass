import { logAction } from '../billing/admin-billing.service';
import { AppSettings } from './app-settings.model';
import type { SettingKey, SettingsInput } from './settings.validation';

export type Settings = Record<SettingKey, number>;

/** Used until the row is read once, e.g. for a cookie set before any setting was needed. */
const DEFAULTS: Settings = {
  otpWrongTries: 3,
  smsPerPhoneDay: 10,
  smsPerDay: 300,
  ownerLoginDays: 30,
  customerLoginDays: 365,
  ownerLockMinutes: 5,
  offerInboxDays: 30,
};

/** What each rule is called in the activity list. */
const NAMES: Record<SettingKey, string> = {
  otpWrongTries: 'wrong codes allowed',
  smsPerPhoneDay: 'SMS a day per number',
  smsPerDay: 'SMS a day for the app',
  ownerLoginDays: 'owner login days',
  customerLoginDays: 'customer login days',
  ownerLockMinutes: 'app lock minutes',
  offerInboxDays: 'days offers stay on cards',
};

// One backend process runs (see PLAN step 8), so saving here keeps every reader up to date.
let cache: Settings | null = null;

const pick = (row: AppSettings): Settings =>
  Object.fromEntries(Object.keys(DEFAULTS).map((key) => [key, row.get(key as SettingKey)])) as Settings;

/** The rules, read from the database once and then kept in memory. */
export async function getSettings(): Promise<Settings> {
  cache ??= pick(await AppSettings.findByPk(1, { rejectOnEmpty: true }));
  return cache;
}

/** The rules without waiting: the saved ones once read, otherwise the defaults. */
export const settingsNow = (): Settings => cache ?? DEFAULTS;

/** For tests that change the row directly. */
export function forgetSettings(): void {
  cache = null;
}

export async function saveSettings(input: SettingsInput): Promise<Settings> {
  const before = await getSettings();
  await AppSettings.update(input, { where: { id: 1 } });
  cache = { ...input };
  const changes = (Object.keys(NAMES) as SettingKey[])
    .filter((key) => before[key] !== input[key])
    .map((key) => `${NAMES[key]} ${before[key]} → ${input[key]}`);
  if (changes.length > 0) await logAction(null, `Changed settings: ${changes.join(', ')}`);
  return cache;
}
