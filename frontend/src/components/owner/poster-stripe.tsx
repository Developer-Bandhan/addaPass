"use client";

import { Hind, Sriracha } from "next/font/google";
import { useRef } from "react";
import { Icon } from "@/components/ui/icon";
import { fitLines, type PosterText } from "@/lib/poster";
import { RoundFood } from "./poster-food";
import {
  ContactRow,
  Editable,
  hasText,
  Lines,
  LogoBadge,
  PAPER,
  PhotoButton,
  useTooLong,
  type SheetProps,
} from "./poster-parts";

const sans = Hind({ weight: ["400", "500", "700"], subsets: ["latin"] });
const brush = Sriracha({ weight: "400", subsets: ["latin"] });

const WHITE = "bg-white text-[#7b0407]";

/** White paper, a dark red stripe in the middle and the food's name in outlined letters. */
export function PosterStripe({ shop, logoUrl, texts, poster, onTooLong, onEdit }: SheetProps) {
  const paper = useRef<HTMLElement>(null);
  useTooLong(paper, onTooLong);
  const has = (...keys: PosterText[]) => hasText(texts, ...keys);

  const main = fitLines(texts.stripeMain, { width: 38, height: 17, letter: 0.69, thin: 0.36, line: 1, maxSize: 11 });
  const free = fitLines(texts.offerFree, { width: 15, height: 7, letter: 0.66, thin: 0.36, line: 1, maxSize: 6 });
  const side = [...texts.biteSide.trim()];

  return (
    <div className="@container">
      <article ref={paper} className={`${PAPER} ${sans.className} bg-white text-[#7b0407]`}>
        <div className="mx-auto flex w-[42cqw] shrink-0 flex-col items-center pt-[12cqw] text-center text-white">
          {/* The next parts are placed on the paper itself. */}
          <svg
            viewBox="0 0 100 141"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <path fill="#7b0407" d="M27.5 0H72.5V88L84 141H16L27.5 88Z" />
          </svg>
          <div className="absolute top-[10cqw] left-[3cqw] w-[21cqw]">
            <Editable part="biteSide" isEmpty={!has("biteSide")} pencil="corner" onEdit={onEdit}>
              <p
                className="text-center leading-[0.86] font-bold text-white uppercase [-webkit-text-stroke:0.45cqw_#7b0407]"
                style={{ fontSize: `${Math.min(21, 104 / (side.length * 0.86))}cqw` }}
              >
                <Lines of={side} />
              </p>
            </Editable>
          </div>
          <div className="absolute top-[14cqw] right-[3.4cqw]">
            <Editable
              part="boldBadge"
              isEmpty={!has("boldBadge", "offerFree")}
              pencil="corner"
              onEdit={onEdit}
            >
              <div className="relative flex h-[21cqw] w-[21cqw] -rotate-6 flex-col items-center justify-center px-[3cqw] uppercase">
                <svg viewBox="-50 -50 100 100" className="absolute inset-0 h-full w-full" aria-hidden="true">
                  <path fill="#7b0407" d={BURST} />
                </svg>
                <p className="relative text-[2cqw] leading-[1.15] font-medium break-words">{texts.boldBadge}</p>
                <p
                  className="relative mt-[0.4cqw] leading-none font-bold whitespace-nowrap"
                  style={{ fontSize: `${free.size}cqw` }}
                >
                  <Lines of={free.lines} />
                </p>
              </div>
              <Rays className="-top-[2.6cqw] -right-[1cqw] rotate-45" />
              <Rays className="-bottom-[2.4cqw] left-[0.4cqw] -rotate-135" />
            </Editable>
          </div>
          <div className="absolute top-[52cqw] right-[3.4cqw] w-[19.4cqw] text-left text-[#7b0407]">
            <Editable part="about" isEmpty={!has("about")} pencil="corner" onEdit={onEdit}>
              <p className="border-l-[0.25cqw] border-[#7b0407] pl-[1.4cqw] text-[2.3cqw] leading-[1.35] font-medium break-words before:absolute before:top-0 before:-left-[0.65cqw] before:h-[1.5cqw] before:w-[1.5cqw] before:rounded-full before:bg-[#7b0407]">
                {texts.about}
              </p>
            </Editable>
          </div>
          <div className="absolute right-[2.6cqw] bottom-[4cqw] flex w-[13.4cqw] flex-col items-center gap-[1cqw] text-[#7b0407]">
            <Editable part="logo" pencil="corner" onEdit={onEdit}>
              <LogoBadge name={shop.name} logoUrl={logoUrl} className="h-[11cqw] w-[11cqw]" />
            </Editable>
            <Editable
              part="name"
              isEmpty={!has("shopName")}
              pencil="corner"
              className="w-full"
              onEdit={onEdit}
            >
              <p className="line-clamp-3 text-[2.2cqw] leading-[1.15] font-bold break-words">{texts.shopName}</p>
            </Editable>
          </div>

          <div className="relative">
            <Editable
              part="stripeOffer"
              isEmpty={!has("stripeTop", "stripeMain", "stripeOffer")}
              pencil="corner"
              onEdit={onEdit}
            >
              <p className="text-[5.6cqw] leading-[1.1] break-words">{texts.stripeTop}</p>
              <p
                className="leading-none font-bold whitespace-nowrap uppercase"
                style={{ fontSize: `${main.size}cqw` }}
              >
                <Lines of={main.lines} />
              </p>
              <div className="mx-auto mt-[1.6cqw] flex w-[28cqw] items-center gap-[2cqw] before:h-[0.25cqw] before:flex-1 before:bg-white after:h-[0.25cqw] after:flex-1 after:bg-white">
                <Icon name="gift" className="h-[4.8cqw] w-[4.8cqw]" />
              </div>
              <p className="mt-[2cqw] w-[40cqw] text-[4cqw] leading-[1.2] font-medium text-balance break-words">
                {texts.stripeOffer}
              </p>
            </Editable>
          </div>
        </div>

        <div className="relative mt-[2.5cqw] min-h-[42cqw] flex-1">
          <div className="absolute top-1/2 left-1/2 flex aspect-square h-[min(100%,57cqw)] -translate-1/2 items-center justify-center overflow-hidden rounded-full border-[1.3cqw] border-white bg-[radial-gradient(circle,#fff3dc_0%,#e9b25a_85%)] shadow-[0_2cqw_4cqw_-1cqw_rgba(30,0,0,0.65)]">
            <RoundFood shop={shop} poster={poster} />
          </div>
          <PhotoButton onEdit={onEdit} className="bottom-1 left-1/2 -translate-x-1/2" />
        </div>

        <div className="relative mx-auto flex w-[56cqw] shrink-0 flex-col items-center gap-[1.6cqw] pt-[3cqw] pb-[4cqw] text-white">
          <Editable part="stripePill" isEmpty={!has("stripePill")} className="mb-[0.8cqw]" onEdit={onEdit}>
            <p
              className={`${brush.className} max-w-[44cqw] rounded-[4cqw] bg-white px-[3.4cqw] py-[1.1cqw] text-center text-[4.4cqw] leading-[1.15] break-words text-[#7b0407]`}
            >
              {texts.stripePill}
            </p>
            <Rays className="top-1/2 -left-[4.6cqw] -translate-y-1/2 -rotate-90" />
            <Rays className="top-1/2 -right-[4.6cqw] -translate-y-1/2 rotate-90" />
          </Editable>
          <Editable part="biteCall" isEmpty={!has("callText")} className="max-w-[46cqw]" onEdit={onEdit}>
            <ContactRow icon="phone" className={WHITE}>{texts.callText}</ContactRow>
          </Editable>
          <Editable part="biteVisit" isEmpty={!has("visitText")} className="max-w-[46cqw]" onEdit={onEdit}>
            <ContactRow icon="pin" className={WHITE}>{texts.visitText}</ContactRow>
          </Editable>
          <p className="text-[1.8cqw] leading-tight opacity-80">Powered by AddaPass Loyalty</p>
        </div>
      </article>
    </div>
  );
}

/** A round badge with 20 points. */
const BURST = `M${Array.from({ length: 40 }, (_, i) => {
  const angle = (i * Math.PI) / 20;
  const radius = i % 2 ? 43 : 49;
  return `${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`;
}).join("L")}Z`;

/** Three short lines, like something that shines. They point up. */
const Rays = ({ className }: { className: string }) => (
  <svg
    viewBox="0 0 40 24"
    className={`absolute h-[2.4cqw] w-[4cqw] ${className}`}
    fill="none"
    // White on the stripe, red on the paper next to the badge.
    stroke={className.includes("top-1/2") ? "#fff" : "#7b0407"}
    strokeWidth="4"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M20 19V4M9 20 3 9M31 20l6-11" />
  </svg>
);
