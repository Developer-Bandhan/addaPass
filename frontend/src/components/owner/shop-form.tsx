"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { PhoneField } from "@/components/ui/phone-field";
import { SlidingBox } from "@/components/ui/sliding-box";
import { ApiError } from "@/lib/api";
import { uploadLogo } from "@/lib/image";
import { showError, showSuccess } from "@/lib/notify";
import { createShop, updateShop, type Shop } from "@/lib/owner-api";
import type { SocialLinks } from "@/lib/social-links";
import { formatVisitGap } from "@/lib/time";
import { formatDays, rewardSteps, type RewardStep } from "@/lib/rewards";
import { RewardList } from "./reward-list";
import { RewardPicture } from "./reward-picture";
import { SocialLinksFields } from "./social-links-fields";
import { MAX_VISITS, VisitStepper } from "./visit-stepper";

const GAP_PRESETS: [number, string][] = [
  [15, "15m"],
  [30, "30m"],
  [60, "1h"],
  [120, "2h"],
  [180, "3h"],
];

const DAYS_PRESETS: [string, string][] = [
  ["", "No limit"],
  ["15", "15 days"],
  ["30", "30 days"],
  ["60", "60 days"],
  ["90", "90 days"],
];
const MAX_REWARD_DAYS = 365;

interface Props {
  /** The shop to edit. Leave out to create a new one. */
  shop?: Shop;
  defaultPhone?: string;
  onSaved: (shop: Shop) => void;
}

export function ShopForm({ shop, defaultPhone = "", onSaved }: Props) {
  const [name, setName] = useState(shop?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(shop?.logoUrl ?? null);
  const [phone, setPhone] = useState(shop?.phone ?? defaultPhone);
  const [mapsUrl, setMapsUrl] = useState(shop?.mapsUrl ?? "");
  const [socialLinks, setSocialLinks] = useState<SocialLinks>(shop?.socialLinks ?? {});
  // All rewards, fewest visits first. "Single" uses only the last one, the free item.
  const [rewards, setRewards] = useState<RewardStep[]>(
    shop ? rewardSteps(shop) : [{ visits: 5, text: "" }],
  );
  const [isMultiple, setIsMultiple] = useState(rewards.length > 1);
  const freeItem = rewards[rewards.length - 1];
  const setFreeItem = (change: Partial<RewardStep>) =>
    setRewards((old) => old.map((r, i) => (i === old.length - 1 ? { ...r, ...change } : r)));
  const [visitGapMinutes, setVisitGapMinutes] = useState(shop?.visitGapMinutes ?? 30);
  const [gapText, setGapText] = useState(String(shop?.visitGapMinutes ?? 30));

  // Days to fill the card. Empty: no limit.
  const [daysText, setDaysText] = useState(String(shop?.rewardDays ?? ""));

  const [uploading, setUploading] = useState(false);
  // Reward pictures that are still uploading. Saving waits for them.
  const [pictureUploads, setPictureUploads] = useState(0);
  const onPictureBusy = (isBusy: boolean) => setPictureUploads((n) => n + (isBusy ? 1 : -1));
  const [saving, setSaving] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});

  /** Wraps a setter so that editing a field also clears its old error. */
  const edit =
    <T,>(field: string, set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setFields((old) => ({ ...old, [field]: "" }));
    };

  async function pickLogo(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      setLogoUrl(await uploadLogo(file));
    } catch (err) {
      showError(err);
    }
    input.value = ""; // lets the same file be chosen again
    setUploading(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFields({});
    const parsedGap = gapText.trim() ? Number(gapText) : 0;
    const extras = isMultiple ? rewards.slice(0, -1) : [];
    const input = {
      name,
      logoUrl,
      phone,
      mapsUrl: mapsUrl.trim() || null,
      socialLinks: Object.fromEntries(Object.entries(socialLinks).filter(([, link]) => link.trim())),
      rewardText: freeItem.text,
      rewardImageUrl: freeItem.imageUrl ?? null,
      visitsRequired: freeItem.visits,
      extraRewards: extras.map((reward) => ({ ...reward, text: reward.text.trim() })),
      rewardDays: daysText ? Number(daysText) : null,
      visitGapMinutes: parsedGap,
    };
    try {
      const result = shop ? await updateShop(shop.id, input) : await createShop(input);
      showSuccess(shop ? "Changes saved." : "Your shop is ready.");
      setSocialLinks(result.socialLinks); // a username became the full link
      onSaved(result);
    } catch (err) {
      showError(err);
      if (err instanceof ApiError) setFields(err.fields);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={submit} noValidate className="stagger space-y-4">
      <section className="space-y-5 rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)] sm:p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Shop profile</h2>
          <p className="mt-0.5 text-xs text-stone-500">Shown on your QR screen and customer cards.</p>
        </div>

        <TextField
          label="Shop name"
          value={name}
          onChange={edit("name", setName)}
          error={fields.name}
          maxLength={100}
          autoComplete="organization"
        />

        <div>
          <p className="mb-2 text-sm font-medium text-stone-800">Logo (optional)</p>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-stone-50/70 p-3">
            <div className="flex min-w-0 items-center gap-3">
              <ShopLogo name={name} url={logoUrl} className="h-12 w-12 rounded-xl" />
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-stone-900">
                  {logoUrl ? "Shop logo added" : "No logo yet"}
                </span>
                <span className="block text-[11px] text-stone-500">Any photo. Saved as a small JPG.</span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <label className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-800 shadow-2xs transition-colors hover:bg-stone-100 focus-within:outline-2 focus-within:outline-brand">
                {uploading ? "Wait…" : logoUrl ? "Change" : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={pickLogo}
                  disabled={uploading}
                  className="sr-only"
                />
              </label>
              {logoUrl && !uploading && (
                <button
                  type="button"
                  onClick={() => setLogoUrl(null)}
                  className="inline-flex min-h-9 cursor-pointer items-center rounded-xl border border-red-200 bg-red-50/70 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <PhoneField
          label="Shop mobile number"
          hint="Customers can call or WhatsApp this number."
          value={phone}
          onChange={edit("phone", setPhone)}
          error={fields.phone}
        />

        <TextField
          label="Google Maps link (optional)"
          hint="In Google Maps, open your shop, tap Share, then Copy link."
          type="url"
          value={mapsUrl}
          onChange={edit("mapsUrl", setMapsUrl)}
          error={fields.mapsUrl}
          placeholder="https://maps.app.goo.gl/…"
        />

        <SocialLinksFields
          links={socialLinks}
          onChange={(platform, value) =>
            edit(`socialLinks.${platform}`, (link: string) =>
              setSocialLinks((old) => ({ ...old, [platform]: link })),
            )(value)
          }
          errors={fields}
        />
      </section>

      <section className="space-y-5 rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)] sm:p-6">
        <div className="border-b border-stone-100 pb-3">
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Loyalty rules</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Set the reward and visit gap. Add a picture of a reward and customers see it when they tap
            the gift on their card.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Reward type"
          className="rounded-xl bg-stone-100 p-1"
        >
          <div className="relative grid grid-cols-2 gap-1 rounded-lg">
            <SlidingBox index={isMultiple ? 1 : 0} count={2} />
            {[
              [false, "Single reward"],
              [true, "Multiple rewards"],
            ].map(([multiple, label]) => (
              <button
                key={String(multiple)}
                type="button"
                role="radio"
                aria-checked={isMultiple === multiple}
                onClick={() => {
                  setIsMultiple(Boolean(multiple));
                  if (!multiple) {
                    // "Single" shows the last reward: leave out new ones that were never named.
                    const named = rewards.filter((r) => r.text.trim());
                    setRewards(named.length ? named : [freeItem]);
                    return;
                  }
                  // Keep the rewards that still come before the free item. With none, the
                  // free item is the first reward and a second one comes as many visits later.
                  const before = rewards.slice(0, -1).filter((r) => r.visits < freeItem.visits);
                  if (before.length) setRewards([...before, freeItem]);
                  else if (freeItem.visits * 2 <= MAX_VISITS) {
                    setRewards([freeItem, { visits: freeItem.visits * 2, text: "" }]);
                  } else {
                    setRewards([{ visits: Math.floor(freeItem.visits / 2), text: "" }, freeItem]);
                  }
                }}
                className={`relative min-h-10 cursor-pointer rounded-lg text-[13px] font-semibold transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-brand ${
                  isMultiple === multiple
                    ? "text-stone-900"
                    : "text-stone-500 hover:text-stone-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {isMultiple ? (
          <div key="multiple" className="animate-fade">
            <RewardList
              rewards={rewards}
              error={
                Object.entries(fields).find(
                  ([key, value]) =>
                    value && (key.startsWith("extraRewards") || key === "rewardText" || key === "visitsRequired"),
                )?.[1]
              }
              onChange={(value) => {
                setRewards(value);
                setFields((old) =>
                  Object.fromEntries(
                    Object.entries(old).filter(
                      ([key]) => !key.startsWith("extraRewards") && key !== "rewardText" && key !== "visitsRequired",
                    ),
                  ),
                );
              }}
              onBusy={onPictureBusy}
            />
          </div>
        ) : (
          <div key="single" className="animate-fade space-y-5">
            <TextField
              label="Free item"
              hint="What the customer gets. Example: 1 Plate Momo"
              value={freeItem.text}
              onChange={edit("rewardText", (text: string) => setFreeItem({ text }))}
              error={fields.rewardText}
              maxLength={60}
            />
            <div>
              <p className="mb-2 text-sm font-medium text-stone-800">Picture of the free item (optional)</p>
              <div className="flex items-center gap-3">
                <RewardPicture
                  url={freeItem.imageUrl}
                  label="the free item"
                  onChange={(imageUrl) => setFreeItem({ imageUrl })}
                  onBusy={onPictureBusy}
                />
                <p className="text-xs text-stone-500">
                  {freeItem.imageUrl ? "Customers see this when they tap the gift." : "Tap to add a photo of the item."}
                </p>
              </div>
              {fields.rewardImageUrl && <p className="mt-1 text-sm text-red-700">{fields.rewardImageUrl}</p>}
            </div>
            <VisitStepper
              value={freeItem.visits}
              onChange={edit("visitsRequired", (visits: number) => setFreeItem({ visits }))}
              error={fields.visitsRequired}
            />
          </div>
        )}

        <RewardDays
          value={daysText}
          onChange={edit("rewardDays", setDaysText)}
          error={fields.rewardDays}
          isChanged={Boolean(shop) && daysText !== String(shop?.rewardDays ?? "")}
        />

        <div>
          <p className="mb-2 text-sm font-medium text-stone-800">Time between two visits</p>
          <div
            className={`flex items-center overflow-hidden rounded-xl border bg-white transition-all focus-within:ring-3 ${
              fields.visitGapMinutes
                ? "border-red-600 focus-within:border-red-600 focus-within:ring-red-600/15"
                : "border-stone-300 focus-within:border-brand focus-within:ring-brand/15"
            }`}
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Visit gap in minutes"
              aria-invalid={Boolean(fields.visitGapMinutes)}
              placeholder="30"
              value={gapText}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                setGapText(digits);
                if (digits) edit("visitGapMinutes", setVisitGapMinutes)(Number(digits));
                else setFields((old) => ({ ...old, visitGapMinutes: "" }));
              }}
              className="h-12 min-w-0 flex-1 bg-transparent px-4 text-base font-medium tabular-nums text-stone-900 placeholder:text-stone-400 focus:outline-none"
            />
            <span className="flex h-12 shrink-0 items-center border-l border-stone-200 bg-stone-50/90 px-3.5 text-xs font-semibold text-stone-600">
              minutes
            </span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {GAP_PRESETS.map(([minutes, label]) => {
              const active = gapText === String(minutes);
              return (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => {
                    setGapText(String(minutes));
                    edit("visitGapMinutes", setVisitGapMinutes)(minutes);
                  }}
                  className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold tabular-nums transition-all ${
                    active
                      ? "bg-brand text-white shadow-2xs"
                      : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <p className="mt-2 text-xs text-stone-500">
            {visitGapMinutes >= 1 && visitGapMinutes <= 1440 && gapText !== ""
              ? `A second scan within ${formatVisitGap(visitGapMinutes)} is not counted.`
              : "Enter between 1 and 1440 minutes (24 hours)."}
          </p>
          {fields.visitGapMinutes && (
            <p className="mt-1 text-sm text-red-700">{fields.visitGapMinutes}</p>
          )}
        </div>
      </section>

      <Button type="submit" busy={saving} disabled={uploading || pictureUploads > 0} className="w-full">
        {shop ? "Save changes" : "Create shop"}
      </Button>
    </form>
  );
}

interface RewardDaysProps {
  /** Only digits. Empty: no limit. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** An existing shop gets another limit: tell what happens to the cards. */
  isChanged: boolean;
}

/** How many days customers have to fill the card. */
function RewardDays({ value, onChange, error, isChanged }: RewardDaysProps) {
  const days = Number(value);
  const isRight = days >= 1 && days <= MAX_REWARD_DAYS;
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-stone-800">Time to finish the card</p>
      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-white transition-all focus-within:ring-3 ${
          error
            ? "border-red-600 focus-within:border-red-600 focus-within:ring-red-600/15"
            : "border-stone-300 focus-within:border-brand focus-within:ring-brand/15"
        }`}
      >
        <input
          type="text"
          inputMode="numeric"
          aria-label="Days to finish the card"
          aria-invalid={Boolean(error)}
          placeholder="No limit"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 3))}
          className="h-12 min-w-0 flex-1 bg-transparent px-4 text-base font-medium tabular-nums text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        <span className="flex h-12 shrink-0 items-center border-l border-stone-200 bg-stone-50/90 px-3.5 text-xs font-semibold text-stone-600">
          days
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {DAYS_PRESETS.map(([preset, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={value === preset}
            onClick={() => onChange(preset)}
            className={`min-h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold tabular-nums transition-all ${
              value === preset
                ? "bg-brand text-white shadow-2xs"
                : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <p className="mt-2 text-xs text-stone-500">
        {value === ""
          ? "Customers can take as long as they want."
          : isRight
            ? `Customers have ${formatDays(days)} from their first visit. After that the card starts again from 0. A reward they already reached is not lost.`
            : `Enter between 1 and ${MAX_REWARD_DAYS} days, or leave it empty for no limit.`}
      </p>
      {isChanged && (value === "" || isRight) && (
        <p className="mt-1 text-xs text-stone-500">
          {isRight && `Cards already started get ${formatDays(days)} from today. `}
          If you printed a poster or QR, print it again.
        </p>
      )}
      {error && <p className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}
