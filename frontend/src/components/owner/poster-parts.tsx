"use client";

import { useEffect, useId, type ReactNode, type RefObject } from "react";
import { Icon } from "@/components/ui/icon";
import type { Shop } from "@/lib/owner-api";
import type { PosterSettings, PosterText, PosterTexts } from "@/lib/poster";
import { PART_TITLES, type PosterPart } from "./poster-editor";

// Used by every poster design. Sizes are in cqw (poster width), so the paper, the preview and
// the small pictures to choose from all look the same.

export type OnEdit = (part: PosterPart) => void;

export interface SheetProps {
  shop: Shop;
  logoUrl: string | null;
  texts: PosterTexts;
  poster: PosterSettings;
  /** Says whether the texts need more room than the paper has. */
  onTooLong?: (isTooLong: boolean) => void;
  /** Left out: only a picture of the poster, without edit buttons. */
  onEdit?: OnEdit;
}

/** The A4 page itself. */
export const PAPER =
  "relative flex aspect-[210/297] flex-col overflow-hidden shadow-[0_14px_34px_-16px_rgba(28,25,23,0.4)] " +
  "print:aspect-[210/296] print:shadow-none print:[print-color-adjust:exact]";

/** Is one of these texts on the poster? */
export const hasText = (texts: PosterTexts, ...keys: PosterText[]) =>
  keys.some((key) => texts[key].trim());

/** Tells whether the blocks inside `ref` need more height than it has. */
export function useTooLong(ref: RefObject<HTMLElement | null>, onTooLong: SheetProps["onTooLong"]) {
  // The blocks change size with their texts, and once more when the fonts have loaded.
  useEffect(() => {
    const box = ref.current;
    if (!box || !onTooLong) return;
    const observer = new ResizeObserver(() => {
      // Adds up the blocks, because scrollHeight would count the edit buttons too.
      const { paddingTop, paddingBottom } = getComputedStyle(box);
      let needed = parseFloat(paddingTop) + parseFloat(paddingBottom);
      for (const block of box.children) needed += block.getBoundingClientRect().height;
      onTooLong(needed > box.clientHeight + 1);
    });
    observer.observe(box);
    for (const block of box.children) observer.observe(block);
    return () => observer.disconnect();
  }, [ref, onTooLong]);
}

const PENCIL_PLACE = {
  /** Right of the text, in the middle */
  side: "top-1/2 left-full ml-1 h-6 w-6 -translate-y-1/2 before:-inset-1",
  /** On the top right corner */
  corner: "-top-3.5 -right-3 h-5 w-5 before:-inset-2",
  /** Inside, at the right end */
  inside: "top-1/2 right-0.5 h-5 w-5 -translate-y-1/2 before:-inset-2",
};

interface EditableProps {
  part: PosterPart;
  /** Nothing to show: a small "+" button on the screen brings the part back. Never printed. */
  isEmpty?: boolean;
  pencil?: keyof typeof PENCIL_PLACE;
  className?: string;
  /** Left out: no button. */
  onEdit?: OnEdit;
  children?: ReactNode;
}

/** A part of the poster with its own edit button. A tap on the part itself works too. */
export function Editable({ part, isEmpty, pencil = "side", className = "", onEdit, children }: EditableProps) {
  const label = PART_TITLES[part];
  if (!onEdit) return isEmpty ? null : <div className={`relative ${className}`}>{children}</div>;
  if (isEmpty) {
    return (
      <button
        type="button"
        onClick={() => onEdit(part)}
        className="block cursor-pointer rounded-md border border-dashed border-stone-500 bg-white/90 px-2 py-0.5 text-[11px] font-medium text-stone-700 print:hidden"
      >
        + {label}
      </button>
    );
  }
  return (
    <div onClick={() => onEdit(part)} className={`relative cursor-pointer ${className}`}>
      {children}
      <button
        type="button"
        aria-label={`Edit: ${label}`}
        // The invisible ring makes the small button easier to hit with a thumb.
        className={`absolute z-10 flex cursor-pointer items-center justify-center rounded-full border border-stone-200 bg-white text-brand shadow-md transition-transform before:absolute hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand print:hidden ${PENCIL_PLACE[pencil]}`}
      >
        <Icon name="edit" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

/** The edit button of the photo, which has no text to stand next to. */
export function PhotoButton({ onEdit, className }: { onEdit?: OnEdit; className: string }) {
  if (!onEdit) return null;
  return (
    <button
      type="button"
      onClick={() => onEdit("photo")}
      className={`absolute z-10 flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-stone-800 shadow-md hover:bg-stone-50 print:hidden ${className}`}
    >
      <Icon name="edit" className="h-3.5 w-3.5 text-brand" />
      Photo
    </button>
  );
}

export const Lines = ({ of }: { of: string[] }) =>
  of.map((line, i) => <span key={i} className="block">{line}</span>);

interface ContactProps {
  icon: "phone" | "pin";
  /** Colours of the round icon */
  className: string;
  children: ReactNode;
}

/** Phone or address with a round icon. */
export const ContactRow = ({ icon, className, children }: ContactProps) => (
  <div className="flex items-center gap-[1.8cqw]">
    <span className={`flex h-[4.4cqw] w-[4.4cqw] shrink-0 items-center justify-center rounded-full ${className}`}>
      <Icon name={icon} className="h-[2.8cqw] w-[2.8cqw]" />
    </span>
    <p className="line-clamp-2 min-w-0 text-[2.8cqw] leading-tight font-medium break-words">{children}</p>
  </div>
);

interface LogoProps {
  name: string;
  logoUrl: string | null;
  /** Its width and height */
  className?: string;
}

/** The shop's logo, or its first letter, inside a round stamp. */
export function LogoBadge({ name, logoUrl, className = "h-[13cqw] w-[13cqw]" }: LogoProps) {
  const id = useId(); // several posters are on the page at once
  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <clipPath id={`${id}-logo`}>
          <circle cx="50" cy="50" r="28" />
        </clipPath>
        <path id={`${id}-top`} d="M 15 50 A 35 35 0 0 1 85 50" />
        <path id={`${id}-bottom`} d="M 9.5 50 A 40.5 40.5 0 0 0 90.5 50" />
      </defs>
      <circle cx="50" cy="50" r="48" fill="#fffaf1" stroke="#201812" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="29" fill={logoUrl ? "#fff" : "#c2410c"} stroke="#201812" strokeWidth="1.2" />
      {logoUrl ? (
        <image
          href={logoUrl}
          x="22"
          y="22"
          width="56"
          height="56"
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id}-logo)`}
        />
      ) : (
        <text x="50" y="61" textAnchor="middle" fontSize="32" fontWeight="700" fill="#fff">
          {[...name.trim()][0]?.toUpperCase()}
        </text>
      )}
      <g fontSize="10" fontWeight="700" fill="#201812" textAnchor="middle">
        <text letterSpacing="1">
          <textPath href={`#${id}-top`} startOffset="50%">ADDAPASS</textPath>
        </text>
        <text fontSize="8.5" letterSpacing="0.4">
          <textPath href={`#${id}-bottom`} startOffset="50%">LOYALTY REWARDS</textPath>
        </text>
      </g>
    </svg>
  );
}

/** A picture of the loyalty card: one circle for each visit, the last one is the gift. */
export function Stamps({ shop, columns, size }: { shop: Shop; columns: number; size: number }) {
  const visits = shop.visitsRequired;
  const gifts = shop.extraRewards.map((gift) => gift.visits);
  return (
    <div
      className="grid gap-[1.3cqw]"
      style={{ gridTemplateColumns: `repeat(${columns}, ${size}cqw)`, fontSize: `${size * (visits <= 10 ? 0.45 : 0.36)}cqw` }}
      aria-hidden="true"
    >
      {Array.from({ length: visits }, (_, i) => {
        const isGift = i === visits - 1 || gifts.includes(i + 1);
        return (
          <span
            key={i}
            className={`flex aspect-square rounded-full border-[0.35cqw] p-[0.4cqw] leading-none font-bold ${
              isGift ? "border-[#d98a1f] text-[#c2410c]" : "border-[#b9432a] text-[#b9432a]"
            }`}
          >
            <span
              className={`flex flex-1 items-center justify-center rounded-full border-[0.18cqw] ${
                isGift ? "border-[#d98a1f]" : "border-dashed border-[#b9432a]"
              }`}
            >
              {isGift ? <Gift /> : i + 1}
            </span>
          </span>
        );
      })}
    </div>
  );
}

const Gift = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="h-[68%] w-[68%]">
    <path d="M3 7.5h8v4H3zm10 0h8v4h-8zM4.5 13H11v8H5.5a1 1 0 0 1-1-1zm8.5 0h6.5v7a1 1 0 0 1-1 1H13z" />
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      d="M12 7C10 2.5 6 2.5 6.3 5c.2 1.6 3 2 5.7 2Zm0 0c2-4.5 6-4.5 5.7-2-.2 1.6-3 2-5.7 2Z"
    />
  </svg>
);
