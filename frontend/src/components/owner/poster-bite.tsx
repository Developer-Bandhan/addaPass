"use client";

import { Anton, Bebas_Neue } from "next/font/google";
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
const narrow = Bebas_Neue({ weight: "400", subsets: ["latin"] });

const GOLD = "bg-[#fdb515] text-[#4c020b]";

/** Cream left, dark red right with a word up the side, tall narrow words and very big food. */
export function PosterBite({ shop, logoUrl, texts, poster, onTooLong, onEdit }: SheetProps) {
  const paper = useRef<HTMLElement>(null);
  useTooLong(paper, onTooLong);
  const has = (...keys: PosterText[]) => hasText(texts, ...keys);

  const letters = { letter: 0.5, thin: 0.27, line: 0.98 };
  const top = fitLines(texts.biteTop, { width: 46, height: 6.6, letter: 0.4, thin: 0.2, maxSize: 6.6 });
  const item = fitLines(texts.boldItem, { ...letters, width: 50, height: 32, maxSize: 23 });
  const free = fitLines(texts.offerFree, { ...letters, width: 49, height: 15, maxSize: 15 });
  const number = fitLines(texts.biteBadgeMain, { ...letters, width: 17, height: 11, maxSize: 11 });
  const side = fitLines(texts.biteSide, { ...letters, width: 100, height: 27, maxSize: 27 });

  return (
    <div className="@container">
      <article
        ref={paper}
        className={`${PAPER} bg-[linear-gradient(100deg,#e3d2bf,#dcc7b1),linear-gradient(#6d0612_82%,#7d0815_82%)] bg-size-[60%_82%,100%_100%] bg-no-repeat text-[#1b1718]`}
      >
        <div className="flex shrink-0 flex-col items-start pt-[5cqw] pl-[7cqw]">
          {/* Placed on the paper itself, behind everything else. */}
          <div className="absolute top-[4cqw] right-[4cqw]">
            <Editable part="biteSide" isEmpty={!has("biteSide")} pencil="corner" onEdit={onEdit}>
              <p
                className={`${heavy.className} rotate-180 leading-none whitespace-nowrap text-[#4c020b] uppercase [writing-mode:vertical-rl]`}
                style={{ fontSize: `${side.size}cqw` }}
              >
                {texts.biteSide}
              </p>
            </Editable>
          </div>

          <div className="relative flex items-center gap-[2cqw]">
            <Editable part="logo" pencil="corner" onEdit={onEdit}>
              <LogoBadge name={shop.name} logoUrl={logoUrl} className="h-[11cqw] w-[11cqw]" />
            </Editable>
            <Editable part="name" isEmpty={!has("shopName")} className="max-w-[31cqw]" onEdit={onEdit}>
              <p className="line-clamp-3 text-[3.2cqw] leading-tight font-bold break-words">{texts.shopName}</p>
            </Editable>
          </div>

          <div className="relative mt-[3.4cqw]">
            <Editable
              part="biteOffer"
              isEmpty={!has("biteTop", "boldItem", "offerFree", "biteLine")}
              pencil="corner"
              onEdit={onEdit}
            >
              <p
                className={`${narrow.className} leading-[1.02] whitespace-nowrap uppercase`}
                style={{ fontSize: `${top.size}cqw` }}
              >
                <Lines of={top.lines} />
              </p>
              <div className={`${heavy.className} leading-[0.98] whitespace-nowrap uppercase`}>
                <p className="text-[#6d0612]" style={{ fontSize: `${item.size}cqw` }}>
                  <Lines of={item.lines} />
                </p>
                <p className="mt-[0.6cqw]" style={{ fontSize: `${free.size}cqw` }}>
                  <Lines of={free.lines} />
                </p>
              </div>
              {has("biteLine") && (
                <p className="mt-[2cqw] flex w-[47cqw] items-center gap-[1.6cqw] text-center text-[2.7cqw] leading-tight font-semibold uppercase before:h-[0.4cqw] before:min-w-[4cqw] before:flex-1 before:bg-[#8c1a22] after:h-[0.4cqw] after:min-w-[4cqw] after:flex-1 after:bg-[#8c1a22]">
                  <span className="min-w-0 break-words">{texts.biteLine}</span>
                </p>
              )}
            </Editable>
          </div>
        </div>

        {/* Takes the height that the texts leave free. */}
        <div className="relative min-h-[31cqw] flex-1">
          <PosterFood
            shop={shop}
            poster={poster}
            cutOut={{
              momo: "right-0 -bottom-[11cqw] h-[calc(100%+30cqw)]",
              drawing: "right-[2cqw] -bottom-[6cqw] h-[calc(100%+12cqw)] w-[46cqw] object-contain object-right-bottom",
            }}
            round="right-[3cqw] -bottom-[8cqw] h-[calc(100%+13cqw)] border-[#fdb515]"
          />
          <PhotoButton onEdit={onEdit} className="right-2 bottom-2" />
          {(has("biteBadgeTop", "biteBadgeMain", "biteBadgeEnd") || onEdit) && (
            <div className="absolute top-[3cqw] left-[6.4cqw]">
              <Editable
                part="biteBadge"
                isEmpty={!has("biteBadgeTop", "biteBadgeMain", "biteBadgeEnd")}
                pencil="corner"
                onEdit={onEdit}
              >
                <div className="relative flex h-[27cqw] w-[25cqw] flex-col items-center pt-[2.7cqw] pr-[1cqw] text-center text-white uppercase">
                  <svg viewBox="0 0 100 108" className="absolute inset-0 h-full w-full" aria-hidden="true">
                    <path fill="#fdb515" d="M2 18Q2 6 14 6H84Q98 8 95 22C91 58 80 88 56 104Q45 110 33 104C9 90 1 58 2 18Z" />
                    <path fill="#6d0612" d="M5 13Q5 1 17 1H87Q101 3 98 17C95 53 84 83 60 98Q49 104 37 98C13 84 4 53 5 13Z" />
                  </svg>
                  <p className={`${narrow.className} relative text-[4.2cqw] leading-none whitespace-nowrap`}>
                    {texts.biteBadgeTop}
                  </p>
                  <p
                    className={`${heavy.className} relative leading-[1.12] whitespace-nowrap text-[#fdb515]`}
                    style={{ fontSize: `${number.size}cqw` }}
                  >
                    {texts.biteBadgeMain}
                  </p>
                  <p className={`${narrow.className} relative text-[4.2cqw] leading-none whitespace-nowrap`}>
                    {texts.biteBadgeEnd}
                  </p>
                </div>
              </Editable>
            </div>
          )}
        </div>

        <div className="relative flex shrink-0 flex-col items-start gap-[1.8cqw] pt-[3cqw] pb-[4.6cqw] pl-[7cqw] text-white">
          <Editable part="bitePill" isEmpty={!has("boldPill")} className="max-w-[50cqw]" onEdit={onEdit}>
            <p className="rounded-[3cqw] bg-[#fdb515] px-[3cqw] py-[1.2cqw] text-[2.5cqw] leading-tight font-bold break-words text-[#4c020b] uppercase">
              {texts.boldPill}
            </p>
          </Editable>
          <Editable part="biteCall" isEmpty={!has("callText")} className="max-w-[50cqw]" onEdit={onEdit}>
            <ContactRow icon="phone" className={GOLD}>{texts.callText}</ContactRow>
          </Editable>
          <Editable part="biteVisit" isEmpty={!has("visitText")} className="max-w-[50cqw]" onEdit={onEdit}>
            <ContactRow icon="pin" className={GOLD}>{texts.visitText}</ContactRow>
          </Editable>
          <p className="absolute right-[5cqw] bottom-[4.8cqw] text-[2cqw] leading-tight font-semibold opacity-80">
            Powered by AddaPass Loyalty
          </p>
        </div>
      </article>
    </div>
  );
}
