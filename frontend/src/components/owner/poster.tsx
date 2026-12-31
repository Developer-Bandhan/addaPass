"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { showError, showSuccess } from "@/lib/notify";
import { updateShop, type Shop } from "@/lib/owner-api";
import { hasRoundPhoto, READY_POSTER, readyTexts, type PosterDesign, type PosterSettings } from "@/lib/poster";
import { PageHeader } from "./page-header";
import { useOwner } from "./owner-context";
import { PosterEditor, type PosterPart } from "./poster-editor";
import { hasBackground } from "./poster-photo";
import { DESIGNS, PosterPicker } from "./poster-picker";

function savedPoster(shop: Shop): PosterSettings {
  const poster = { ...READY_POSTER, ...shop.poster };
  // A design that is no longer offered, or that the admin hid: the first one that is. The texts stay.
  return shop.posterDesigns.includes(poster.design) ? poster : { ...poster, design: shop.posterDesigns[0] };
}

export function Poster() {
  const { shop, setShop } = useOwner();
  const saved = savedPoster(shop);
  // What the poster shows: the saved one, or the change in the open edit box.
  const [draft, setDraft] = useState(saved);
  const [logoUrl, setLogoUrl] = useState(shop.logoUrl);
  const [part, setPart] = useState<PosterPart>("name");
  const [isEditing, setIsEditing] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [isTooLong, setIsTooLong] = useState(false);
  // A poster that is already too long can be made shorter one text at a time.
  const [wasTooLong, setWasTooLong] = useState(false);

  const ready = readyTexts(shop);
  const texts = { ...ready, ...draft.texts };

  function edit(next: PosterPart) {
    setPart(next);
    setWasTooLong(isTooLong);
    setIsEditing(true);
  }

  function cancel() {
    setDraft(saved);
    setLogoUrl(shop.logoUrl);
    setIsEditing(false);
  }

  async function save() {
    const updated = await updateShop(
      shop.id,
      part === "logo" ? { logoUrl } : { poster: draft },
    );
    setShop(updated);
    setDraft(savedPoster(updated));
    setLogoUrl(updated.logoUrl);
    setIsEditing(false);
    showSuccess("Saved.");
  }

  /** Shows the design at once and saves it. The texts and the photo stay. */
  async function pickDesign(design: PosterDesign) {
    const next = { ...saved, design };
    setDraft(next);
    setIsPicking(true);
    try {
      setShop(await updateShop(shop.id, { poster: next }));
    } catch (err) {
      setDraft(saved);
      showError(err);
    }
    setIsPicking(false);
  }

  async function reset() {
    setIsResetting(true);
    try {
      // The chosen design stays.
      const updated = await updateShop(shop.id, {
        poster: { ...READY_POSTER, design: saved.design },
      });
      setShop(updated);
      setDraft(savedPoster(updated));
      setIsResetOpen(false);
      showSuccess("The poster is back to the original.");
    } catch (err) {
      setIsResetOpen(false);
      showError(err);
    }
    setIsResetting(false);
  }

  const { Sheet } = DESIGNS[draft.design];

  return (
    <>
      <div className="stagger mb-5 space-y-3 print:hidden">
        <PageHeader title="Wall poster" />
        <p className="text-sm text-stone-600">
          {shop.posterDesigns.length > 1 && "Choose a design. "}Tap <Icon name="edit" className="inline h-3.5 w-3.5 align-[-2px] text-brand" /> to change a
          part of it. Then print it for your wall.
        </p>
        {shop.posterDesigns.length > 1 && (
          <PosterPicker
            design={draft.design}
            disabled={isPicking}
            onPick={pickDesign}
            shop={shop}
            logoUrl={logoUrl}
            texts={texts}
            poster={draft}
          />
        )}
        <PhotoTip poster={draft} />
        <Button onClick={() => window.print()} className="w-full">
          Print
        </Button>
        {isTooLong && !isEditing && (
          <p role="alert" className="text-sm text-red-700">
            The texts do not fit on the paper. Please make some of them shorter.
          </p>
        )}
      </div>

      <Sheet
        shop={shop}
        logoUrl={logoUrl}
        texts={texts}
        poster={draft}
        onTooLong={setIsTooLong}
        onEdit={edit}
      />

      {!isReadyPoster(saved) && (
        <button
          type="button"
          onClick={() => setIsResetOpen(true)}
          className="mx-auto mt-4 block min-h-10 cursor-pointer px-4 text-sm font-medium text-stone-500 underline hover:text-stone-800 print:hidden"
        >
          Back to the original texts
        </button>
      )}

      <PosterEditor
        part={part}
        isOpen={isEditing}
        shopName={shop.name}
        logoUrl={logoUrl}
        texts={texts}
        ready={ready}
        poster={draft}
        isTooLong={isTooLong && !wasTooLong}
        onLogo={setLogoUrl}
        onChange={setDraft}
        onSave={save}
        onClose={cancel}
      />
      <ConfirmDialog
        isOpen={isResetOpen}
        title="Back to the original texts?"
        confirmLabel="Yes, go back"
        confirmVariant="danger"
        busy={isResetting}
        onConfirm={reset}
        onClose={() => setIsResetOpen(false)}
      >
        Your own texts and photo will be removed from every design.
      </ConfirmDialog>
    </>
  );
}

/** Says which photo the chosen design needs, before the owner picks one. */
function PhotoTip({ poster }: { poster: PosterSettings }) {
  const { name } = DESIGNS[poster.design];
  const isRound = hasRoundPhoto(poster.design);
  const isWrong = !isRound && !!poster.photoUrl && hasBackground(poster.photoUrl);
  return (
    <p
      role="status"
      className={`rounded-xl px-4 py-3 text-sm ${isWrong ? "bg-amber-100 text-amber-950" : "bg-stone-100 text-stone-700"}`}
    >
      <b>Photo for {name}:</b>{" "}
      {isRound
        ? "any food photo is fine. It shows in a circle."
        : isWrong
          ? "your photo still has its background. Tap Photo on the poster and choose it again, and we remove the background."
          : "use a picture without a background (PNG). If yours has one, we try to remove it."}
    </p>
  );
}

const isReadyPoster = (poster: PosterSettings) =>
  !poster.photoUrl && Object.keys(poster.texts).length === 0;
