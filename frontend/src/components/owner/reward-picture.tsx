"use client";

import { useState, type ChangeEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { uploadRewardImage } from "@/lib/image";
import { showError } from "@/lib/notify";

interface Props {
  url: string | null | undefined;
  /** Says which reward, for screen readers, like "Reward 2". */
  label: string;
  onChange: (url: string | null) => void;
  /** True while a picture uploads, so the form waits before saving. */
  onBusy: (isBusy: boolean) => void;
}

/**
 * A small square to add a picture of a reward. Customers see it when they tap the gift on
 * their card. The picture is uploaded at once, as a small JPEG; saving the form keeps it.
 */
export function RewardPicture({ url, label, onChange, onBusy }: Props) {
  const [isUploading, setIsUploading] = useState(false);

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setIsUploading(true);
    onBusy(true);
    try {
      onChange(await uploadRewardImage(file));
    } catch (err) {
      showError(err);
    }
    input.value = ""; // lets the same file be chosen again
    setIsUploading(false);
    onBusy(false);
  }

  return (
    <div className="relative h-12 w-12 shrink-0">
      <label
        className={`flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand ${
          url ? "bg-stone-100" : "border border-dashed border-stone-300 bg-stone-50 text-stone-500 hover:border-stone-400 hover:bg-stone-100"
        }`}
      >
        {url ? (
          // Pictures come from our own uploads; next/image adds nothing for a 48px square.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" className="h-full w-full object-cover" />
        ) : (
          <Icon name="camera" className="h-5 w-5" />
        )}
        {isUploading && (
          <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-white/80 text-[10px] font-semibold text-stone-700">
            Wait…
          </span>
        )}
        <input
          type="file"
          accept="image/*"
          aria-label={url ? `Change the picture of ${label}` : `Add a picture of ${label}`}
          onChange={pick}
          disabled={isUploading}
          className="sr-only"
        />
      </label>
      {url && !isUploading && (
        <button
          type="button"
          aria-label={`Remove the picture of ${label}`}
          onClick={() => onChange(null)}
          className="absolute -top-1.5 -right-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-stone-800 text-white shadow-sm ring-2 ring-white hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <Icon name="close" className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
