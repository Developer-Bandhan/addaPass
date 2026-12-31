"use client";

import { useEffect, useRef, type ComponentType } from "react";
import { Icon } from "@/components/ui/icon";
import type { PosterDesign } from "@/lib/poster";
import { PosterBite } from "./poster-bite";
import { PosterBold } from "./poster-bold";
import { PosterClassic } from "./poster-classic";
import type { SheetProps } from "./poster-parts";
import { PosterRoyal } from "./poster-royal";
import { PosterStripe } from "./poster-stripe";

interface Design {
  name: string;
  Sheet: ComponentType<SheetProps>;
}

/**
 * Every poster design, in the order the owner sees them. To add one: a new sheet component here,
 * its name in POSTER_DESIGNS (frontend lib/poster.ts and backend modules/shops/poster.ts).
 */
export const DESIGNS: Record<PosterDesign, Design> = {
  classic: { name: "Classic", Sheet: PosterClassic },
  bold: { name: "Bold red", Sheet: PosterBold },
  bite: { name: "Big bite", Sheet: PosterBite },
  stripe: { name: "Red stripe", Sheet: PosterStripe },
  royal: { name: "Royal", Sheet: PosterRoyal },
};

interface Props extends Omit<SheetProps, "onTooLong" | "onEdit"> {
  design: PosterDesign;
  disabled: boolean;
  onPick: (design: PosterDesign) => void;
}

/**
 * Small pictures of the designs the admin did not hide, with the shop's own texts. A tap chooses one. No scroll bar:
 * a phone swipes the row, and a wider screen shows five in a row, then the next row.
 */
export function PosterPicker({ design, disabled, onPick, ...sheet }: Props) {
  const row = useRef<HTMLDivElement>(null);
  // Brings the chosen design into view when the page opens.
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.parentElement;
    if (row.current && chosen) row.current.scrollLeft = chosen.offsetLeft - row.current.clientWidth / 2 + 48;
  }, []);

  return (
    <div ref={row} className="relative -mx-5 flex gap-3 overflow-x-auto px-5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-5" role="group" aria-label="Poster design">
      {sheet.shop.posterDesigns.map((key) => {
        const { name, Sheet } = DESIGNS[key];
        const isChosen = key === design;
        return (
          <div key={key} className="relative w-24 shrink-0 sm:w-auto">
            <div
              inert
              className={`overflow-hidden rounded-lg ring-2 ring-offset-2 ring-offset-[#faf8f5] ${isChosen ? "ring-brand" : "ring-transparent"}`}
            >
              <Sheet {...sheet} />
            </div>
            <p className={`mt-2 text-center text-xs ${isChosen ? "font-bold text-brand" : "font-medium text-stone-600"}`}>
              {name}
            </p>
            {isChosen && (
              <span className="absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white shadow-sm">
                <Icon name="check" className="h-3 w-3" />
              </span>
            )}
            <button
              type="button"
              aria-label={name}
              aria-pressed={isChosen}
              disabled={disabled}
              onClick={() => !isChosen && onPick(key)}
              className="absolute inset-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
            />
          </div>
        );
      })}
    </div>
  );
}
