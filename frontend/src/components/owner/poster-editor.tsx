"use client";

import Link from "next/link";
import { useId, useState, type ChangeEvent } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, inputClass, TextField } from "@/components/ui/field";
import { errorMessage } from "@/lib/api";
import { uploadLogo, uploadPosterPhoto } from "@/lib/image";
import {
  hasRoundPhoto,
  PHOTO_SIZE,
  POSTER_TEXTS,
  withText,
  type PosterSettings,
  type PosterText,
  type PosterTexts,
} from "@/lib/poster";
import { hasBackground, PosterCutOut, PosterPhoto } from "./poster-photo";

/** Every part of the poster that has an edit button. */
export const PART_TITLES = {
  logo: "Logo",
  name: "Shop name",
  offer: "Offer",
  photo: "Photo",
  about: "Text under the offer",
  stamps: "Stamps title",
  steps: "Steps title",
  step1: "Step 1",
  step2: "Step 2",
  step3: "Step 3",
  strip: "Light strip",
  visit: "Address",
  call: "Phone",
  boldOffer: "Offer",
  boldBadge: "Free badge",
  boldPill: "Red button",
  biteOffer: "Offer",
  biteBadge: "Visits badge",
  bitePill: "Yellow button",
  biteSide: "Side word",
  biteVisit: "Address",
  biteCall: "Phone",
  stripeOffer: "Offer",
  stripePill: "White button",
  royalOffer: "Offer",
};

export type PosterPart = keyof typeof PART_TITLES;

const FIELDS: Record<Exclude<PosterPart, "logo" | "photo">, [PosterText, string][]> = {
  name: [["shopName", "Name on the poster"]],
  offer: [
    ["offerTop", "First line"],
    ["offerMain", "Second line"],
    ["offerFree", "Yellow word"],
  ],
  about: [["about", "Text"]],
  stamps: [["stampsTitle", "Title"]],
  steps: [["stepsTitle", "Title"]],
  step1: [["step1Title", "Title"], ["step1Text", "Text"]],
  step2: [["step2Title", "Title"], ["step2Text", "Text"]],
  step3: [["step3Title", "Title"], ["step3Text", "Text"]],
  strip: [["strip", "Text"]],
  visit: [["visitTitle", "Title"], ["visitText", "Address or shop name"]],
  call: [["callTitle", "Title"], ["callText", "Phone number"]],
  boldOffer: [["boldTop", "Small line"], ["boldItem", "Big words"]],
  boldBadge: [["boldBadge", "Small text"], ["offerFree", "Big word"]],
  boldPill: [["boldPill", "Text"]],
  biteOffer: [
    ["biteTop", "Small line"],
    ["boldItem", "Big words"],
    ["offerFree", "Black word"],
    ["biteLine", "Last line"],
  ],
  biteBadge: [["biteBadgeTop", "Above"], ["biteBadgeMain", "Big number"], ["biteBadgeEnd", "Below"]],
  bitePill: [["boldPill", "Text"]],
  biteSide: [["biteSide", "Word"]],
  biteVisit: [["visitText", "Address or shop name"]],
  biteCall: [["callText", "Phone number"]],
  stripeOffer: [["stripeTop", "Small line"], ["stripeMain", "Big word"], ["stripeOffer", "Last line"]],
  stripePill: [["stripePill", "Text"]],
  royalOffer: [
    ["royalTop", "Black words"],
    ["boldItem", "Red words"],
    ["offerFree", "Last red word"],
  ],
};

interface Props {
  part: PosterPart;
  isOpen: boolean;
  shopName: string;
  logoUrl: string | null;
  /** What the poster shows now. */
  texts: PosterTexts;
  ready: PosterTexts;
  poster: PosterSettings;
  /** This change makes the texts too long for the paper. */
  isTooLong: boolean;
  onLogo: (url: string | null) => void;
  /** Takes a function, so quick changes are not lost. */
  onChange: (change: (poster: PosterSettings) => PosterSettings) => void;
  onSave: () => Promise<void>;
  /** Closed without saving. */
  onClose: () => void;
}

/** A small box that changes one part of the wall poster. */
export function PosterEditor(props: Props) {
  const { part, texts, ready, poster, logoUrl, onChange, onLogo } = props;
  const [isBusy, setIsBusy] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [error, setError] = useState("");
  const sliderId = useId();
  const sizeId = useId();

  async function run(action: () => Promise<void>) {
    if (isBusy) return;
    setIsBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err)); // a toast would be hidden behind the box
    }
    setIsBusy(false);
  }

  const save = () => {
    if (!props.isTooLong) void run(props.onSave);
  };

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // lets the same file be chosen again
    if (!file) return;
    void run(async () => {
      if (part === "logo") return onLogo(await uploadLogo(file));
      setIsPicking(true);
      const photoUrl = await uploadPosterPhoto(file, hasRoundPhoto(poster.design)).finally(() => setIsPicking(false));
      onChange((old) => ({ ...old, photoUrl, photoX: 50, photoSize: 100 }));
    });
  }

  const isPicture = part === "logo" || part === "photo";
  const fields = isPicture ? [] : FIELDS[part];
  const picture = part === "logo" ? logoUrl : poster.photoUrl;
  const removePicture = () =>
    part === "logo" ? onLogo(null) : onChange((old) => ({ ...old, photoUrl: null, photoX: 50, photoSize: 100 }));

  return (
    <ConfirmDialog
      isOpen={props.isOpen}
      title={PART_TITLES[part]}
      confirmLabel="Save"
      busy={isBusy}
      confirmDisabled={props.isTooLong}
      onConfirm={save}
      onClose={() => {
        setError("");
        props.onClose();
      }}
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="mt-3 space-y-3"
      >
        {isPicture && (
          <>
            <div className="flex items-center gap-3">
              {part === "logo" ? (
                <ShopLogo name={props.shopName} url={logoUrl} className="h-14 w-14 rounded-xl" />
              ) : (
                picture && (
                  <div className="h-24 w-20 overflow-hidden rounded-lg bg-stone-200">
                    {hasBackground(picture) ? (
                      <PosterPhoto url={picture} x={poster.photoX} size={poster.photoSize} />
                    ) : (
                      <PosterCutOut url={picture} />
                    )}
                  </div>
                )
              )}
              <div className="flex-1 space-y-2">
                <label
                  className={`${buttonClass("secondary")} w-full px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand`}
                >
                  {picture ? "Change" : "Choose a picture"}
                  <input type="file" accept="image/*" onChange={pick} disabled={isBusy} className="sr-only" />
                </label>
                {picture && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={removePicture}
                    className="min-h-8 w-full cursor-pointer text-sm font-medium text-red-700"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            {part === "photo" && (
              <p role="status" className="text-xs text-stone-500">
                {isPicking
                  ? "Removing the background… The first time can take a minute."
                  : hasRoundPhoto(poster.design)
                    ? "Any food photo is fine here. It shows in a circle."
                    : "Best: a PNG picture without a background, with all of the food in it. If there is a background, we try to remove it."}
              </p>
            )}
            {part === "photo" && picture && (
              <div>
                <label htmlFor={sliderId} className="block text-sm font-medium text-stone-800">
                  Move left or right
                </label>
                <input
                  id={sliderId}
                  type="range"
                  min={0}
                  max={100}
                  value={poster.photoX}
                  onChange={(e) => {
                    const photoX = Number(e.target.value);
                    onChange((old) => ({ ...old, photoX }));
                  }}
                  className="h-8 w-full cursor-pointer accent-brand"
                />
                <label htmlFor={sizeId} className="mt-2 block text-sm font-medium text-stone-800">
                  Smaller or bigger
                </label>
                <input
                  id={sizeId}
                  type="range"
                  min={PHOTO_SIZE.min}
                  max={PHOTO_SIZE.max}
                  value={poster.photoSize}
                  onChange={(e) => {
                    const photoSize = Number(e.target.value);
                    onChange((old) => ({ ...old, photoSize }));
                  }}
                  className="h-8 w-full cursor-pointer accent-brand"
                />
              </div>
            )}
            {part === "logo" && (
              <p className="text-xs text-stone-500">This also changes the logo on your customers&apos; cards.</p>
            )}
          </>
        )}

        {fields.map(([key, label]) => {
          const change = (value: string) => onChange((old) => withText(old, key, value, ready));
          const common = { name: key, value: texts[key], maxLength: POSTER_TEXTS[key] };
          return key === "about" || key === "strip" ? (
            <Field key={key} label={label}>
              {(a11y) => (
                <textarea
                  {...common}
                  {...a11y}
                  rows={3}
                  onChange={(e) => change(e.target.value.replace(/\n/g, " "))}
                  className={`${inputClass} py-3`}
                />
              )}
            </Field>
          ) : (
            <TextField key={key} label={label} {...common} onChange={change} />
          );
        })}

        {!isPicture && (
          <div className="flex items-start justify-between gap-3 text-xs text-stone-500">
            <span>Empty = not on the poster.</span>
            {fields.some(([key]) => poster.texts[key] !== undefined) && (
              <button
                type="button"
                onClick={() =>
                  onChange((old) =>
                    fields.reduce((next, [key]) => withText(next, key, ready[key], ready), old),
                  )
                }
                className="shrink-0 cursor-pointer font-semibold text-brand underline"
              >
                Original text
              </button>
            )}
          </div>
        )}
        {part === "stamps" && (
          <p className="text-xs text-stone-500">
            To change the number of stamps, open{" "}
            <Link href="/owner/settings" className="font-semibold text-brand underline">
              Edit shop
            </Link>
            .
          </p>
        )}
        {(props.isTooLong || error) && (
          <p role="alert" className="text-sm text-red-700">
            {error || "This is too long for the paper. Please make it shorter."}
          </p>
        )}
        {/* Lets Enter save; the visible button is outside this form. */}
        <button type="submit" hidden />
      </form>
    </ConfirmDialog>
  );
}
