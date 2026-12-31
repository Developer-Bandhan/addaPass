"use client";

import { Anton } from "next/font/google";
import { useRef } from "react";
import { fitLines, type PosterText } from "@/lib/poster";
import { PosterFood } from "./poster-food";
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

const heavy = Anton({ weight: "400", subsets: ["latin"] });

const RED = "bg-[#b3110f] text-white";

/** A sunny wall with a red circle; the food stands on a stone with a red cloth. */
export function PosterRoyal({ shop, logoUrl, texts, poster, onTooLong, onEdit }: SheetProps) {
  const paper = useRef<HTMLElement>(null);
  useTooLong(paper, onTooLong);
  const has = (...keys: PosterText[]) => hasText(texts, ...keys);

  const letters = { width: 45, letter: 0.49, thin: 0.26, line: 1, maxSize: 13 };
  const redWords = `${texts.boldItem} ${texts.offerFree}`;
  const red = { ...letters, height: 34 };
  // All lines have the same size: the one that both texts can have.
  const limit = redWords.trim() ? fitLines(redWords, red).size : letters.maxSize;
  const top = fitLines(texts.royalTop, { ...letters, height: 22, maxSize: limit });
  const size = has("royalTop") ? top.size : limit;
  const item = fitLines(redWords, { ...red, maxSize: size });

  return (
    <div className="@container">
      <article ref={paper} className={`${PAPER} bg-[#e3d5c3] text-[#15100e]`}>
        <div className="flex shrink-0 flex-col items-start pt-[5cqw] pl-[6cqw]">
          {/* The wall and the food are placed on the paper itself. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/poster/stone-wall.webp" alt="" className="absolute inset-0 h-full w-full" />
          <PosterFood
            shop={shop}
            poster={poster}
            cutOut={{
              momo: "right-0 bottom-[35cqw] h-[67cqw] drop-shadow-[-1cqw_1cqw_1.2cqw_rgba(40,20,5,0.45)]",
              drawing: "right-[2cqw] bottom-[36cqw] w-[51cqw] drop-shadow-[-1cqw_1cqw_1.2cqw_rgba(40,20,5,0.45)]",
            }}
            round="right-[5cqw] bottom-[36cqw] h-[48cqw] border-[#f3e6d3]"
          />
          <PhotoButton onEdit={onEdit} className="right-2 bottom-[37cqw]" />

          <div className="relative flex items-center gap-[2cqw]">
            <Editable part="logo" pencil="corner" onEdit={onEdit}>
              <LogoBadge name={shop.name} logoUrl={logoUrl} className="h-[10cqw] w-[10cqw]" />
            </Editable>
            <Editable part="name" isEmpty={!has("shopName")} className="max-w-[34cqw]" onEdit={onEdit}>
              <p className="line-clamp-2 text-[3.4cqw] leading-tight font-extrabold break-words">
                {texts.shopName}
              </p>
            </Editable>
          </div>

          <div className="relative mt-[5cqw]">
            <Editable
              part="royalOffer"
              isEmpty={!has("royalTop", "boldItem", "offerFree")}
              pencil="corner"
              onEdit={onEdit}
            >
              <div
                className={`${heavy.className} leading-none tracking-[-0.01em] whitespace-nowrap uppercase`}
                style={{ fontSize: `${size}cqw` }}
              >
                {has("royalTop") && <p><Lines of={top.lines} /></p>}
                {has("boldItem", "offerFree") && (
                  <p className="text-[#a80d0d]"><Lines of={item.lines} /></p>
                )}
              </div>
            </Editable>
          </div>
          <div className="relative mt-[3cqw] w-[37cqw]">
            <Editable part="about" isEmpty={!has("about")} onEdit={onEdit}>
              <p className="text-[2.1cqw] leading-[1.4] font-medium tracking-[0.04em] break-words uppercase before:mb-[2cqw] before:block before:h-[0.6cqw] before:w-[6cqw] before:bg-[#c01515]">
                {texts.about}
              </p>
            </Editable>
          </div>
        </div>

        <div className="min-h-[14cqw] flex-1" />

        <div className="relative flex shrink-0 flex-col items-start gap-[1.4cqw] pb-[4cqw] pl-[6cqw] text-white">
          <Editable part="biteCall" isEmpty={!has("callText")} className="max-w-[36cqw]" onEdit={onEdit}>
            <ContactRow icon="phone" className={RED}>{texts.callText}</ContactRow>
          </Editable>
          <Editable part="biteVisit" isEmpty={!has("visitText")} className="max-w-[40cqw]" onEdit={onEdit}>
            <ContactRow icon="pin" className={RED}>{texts.visitText}</ContactRow>
          </Editable>
          <p className="text-[1.8cqw] leading-tight opacity-85">Powered by AddaPass Loyalty</p>
        </div>
      </article>
    </div>
  );
}
