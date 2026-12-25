"use client";

import { Archivo, Climate_Crisis } from "next/font/google";
import { useRef, type ReactNode } from "react";
import type { Shop } from "@/lib/owner-api";
import { fitLines, foodSymbol, type PosterSettings, type PosterText } from "@/lib/poster";
import {
  Editable,
  hasText,
  LogoBadge,
  PAPER,
  PhotoButton,
  Stamps,
  useTooLong,
  type SheetProps,
} from "./poster-parts";
import { PosterPhoto } from "./poster-photo";

const heavy = Climate_Crisis({ weight: "400", subsets: ["latin"] });
const wide = Archivo({ subsets: ["latin"], axes: ["wdth"] });

/** Red above, cream below, a very big free item and a round photo in the middle. */
export function PosterBold({ shop, logoUrl, texts, poster, onTooLong, onEdit }: SheetProps) {
  const visits = shop.visitsRequired;
  const paper = useRef<HTMLElement>(null);
  useTooLong(paper, onTooLong);
  const has = (...keys: PosterText[]) => hasText(texts, ...keys);

  const top = fitLines(texts.boldTop, { width: 84, height: 5, letter: 0.84, maxSize: 4.8 });
  const item = fitLines(texts.boldItem, {
    width: 84,
    height: 28.5,
    letter: 1.04,
    thin: 0.45,
    line: 0.86,
    maxSize: 18,
  });
  const free = fitLines(texts.offerFree, { width: 22, height: 8, letter: 1, maxSize: 7 });

  return (
    <div className="@container">
      <article ref={paper} className={`${PAPER} bg-[#8f0b06] text-[#8f0b06]`}>
        <div className="flex shrink-0 flex-col items-center px-[4cqw] pt-[3.4cqw] text-center text-[#fff6d6]">
          <Editable part="logo" pencil="corner" onEdit={onEdit}>
            <LogoBadge name={shop.name} logoUrl={logoUrl} className="h-[11cqw] w-[11cqw]" />
          </Editable>
          <div className="mt-[1cqw]">
            <Editable part="name" isEmpty={!has("shopName")} className="max-w-[72cqw]" onEdit={onEdit}>
              <p className="line-clamp-2 text-[3.6cqw] leading-tight font-bold break-words">
                {texts.shopName}
              </p>
            </Editable>
          </div>
          <div className="mt-[1.4cqw]">
            <Editable
              part="boldOffer"
              isEmpty={!has("boldTop", "boldItem")}
              pencil="corner"
              className="px-[1cqw]"
              onEdit={onEdit}
            >
              <p
                className={`${wide.className} leading-[1.1] font-black whitespace-nowrap uppercase [font-stretch:125%]`}
                style={{ fontSize: `${top.size}cqw` }}
              >
                {top.lines.map((line, i) => (
                  <span key={i} className="block">{line}</span>
                ))}
              </p>
              <p
                className={`${heavy.className} mt-[0.6cqw] leading-[0.86] tracking-[0.02em] whitespace-nowrap uppercase`}
                style={{ fontSize: `${item.size}cqw` }}
              >
                {item.lines.map((line, i) => (
                  <span key={i} className="block">{line}</span>
                ))}
              </p>
            </Editable>
          </div>
        </div>

        {/* Takes the height that the texts leave free. Above the next block, for the shadows. */}
        <div className="relative z-10 min-h-[25cqw] flex-1">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-[calc(100%+1px)] w-full"
            aria-hidden="true"
          >
            <path fill="#fff6d6" d="M0 84 100 30V100H0Z" />
          </svg>
          <div
            // Just over the bottom of big words. Small words would be hard to read then.
            className={`absolute inset-x-0 -bottom-[1.6cqw] flex items-center justify-center ${item.lines.length > 2 ? "top-[0.8cqw]" : "-top-[2.6cqw]"}`}
          >
            <RoundPicture shop={shop} poster={poster} />
          </div>
          <PhotoButton onEdit={onEdit} className="top-1/2 left-2" />

          {(has("boldBadge", "offerFree") || onEdit) && (
            <div className="absolute right-[5cqw] bottom-[2cqw]">
              <Editable
                part="boldBadge"
                isEmpty={!has("boldBadge", "offerFree")}
                pencil="corner"
                onEdit={onEdit}
              >
                <div className="w-[26cqw] text-center uppercase shadow-[0_1cqw_2.5cqw_-0.8cqw_rgba(40,0,0,0.55)]">
                  {has("boldBadge") && (
                    <p className="bg-white px-[1.5cqw] py-[1.4cqw] text-[2.7cqw] leading-[1.1] font-bold break-words">
                      {texts.boldBadge}
                    </p>
                  )}
                  {has("offerFree") && (
                    <p
                      className={`${heavy.className} bg-[#8f0b06] px-[1cqw] py-[1cqw] leading-[1.1] tracking-[0.03em] whitespace-nowrap text-[#fff6d6]`}
                      style={{ fontSize: `${free.size}cqw` }}
                    >
                      {free.lines.map((line, i) => (
                        <span key={i} className="block">{line}</span>
                      ))}
                    </p>
                  )}
                </div>
              </Editable>
            </div>
          )}
        </div>

        <div className="relative flex shrink-0 flex-col items-center gap-[2cqw] bg-[#fff6d6] px-[6cqw] pt-[3cqw] pb-[2.4cqw]">
          <Stamps
            shop={shop}
            columns={Math.min(visits, 10)}
            size={visits <= 5 ? 6.6 : visits <= 10 ? 5.8 : 4.2}
          />
          <Editable part="about" isEmpty={!has("about")} className="w-[66cqw]" onEdit={onEdit}>
            <p className="text-center text-[2.8cqw] leading-[1.25] font-semibold text-balance break-words">
              {texts.about}
            </p>
          </Editable>
          <Editable part="boldPill" isEmpty={!has("boldPill")} className="max-w-[78cqw]" onEdit={onEdit}>
            <p className="rounded-[3cqw] bg-[#8f0b06] px-[3.4cqw] py-[1.2cqw] text-center text-[2.9cqw] leading-tight font-bold break-words text-[#fff6d6] uppercase">
              {texts.boldPill}
            </p>
          </Editable>
          <div className="mt-[0.4cqw] flex w-full items-start justify-between gap-[3cqw] border-t-[0.2cqw] border-[#8f0b06]/30 pt-[1.8cqw]">
            <Editable
              part="visit"
              isEmpty={!has("visitTitle", "visitText")}
              className="max-w-[36cqw]"
              onEdit={onEdit}
            >
              <Contact title={texts.visitTitle}>{texts.visitText}</Contact>
            </Editable>
            <Editable
              part="call"
              isEmpty={!has("callTitle", "callText")}
              className="max-w-[24cqw]"
              onEdit={onEdit}
            >
              <Contact title={texts.callTitle}>{texts.callText}</Contact>
            </Editable>
            <div className="shrink-0">
              <Contact title="Powered by:">AddaPass Loyalty</Contact>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

const MOMO = "/poster/momo-round.jpg";

/** The food on a round plate. */
function RoundPicture({ shop, poster }: { shop: Shop; poster: PosterSettings }) {
  const symbol = foodSymbol(shop);
  return (
    <div className="flex aspect-square h-[95%] items-center justify-center overflow-hidden rounded-full border-[1.4cqw] border-white bg-[radial-gradient(circle,#e9a23b_0%,#c2410c_75%)] text-[26cqw] shadow-[0_2cqw_4cqw_-1cqw_rgba(40,0,0,0.6)]">
      {poster.photoUrl ? (
        <PosterPhoto url={poster.photoUrl} x={poster.photoX} size={poster.photoSize} />
      ) : symbol === "momo" ? (
        <PosterPhoto url={MOMO} />
      ) : (
        <span aria-hidden="true">{symbol}</span>
      )}
    </div>
  );
}

const Contact = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <p className="text-[1.8cqw] leading-tight font-bold break-words uppercase opacity-75">{title}</p>
    <p className="mt-[0.3cqw] line-clamp-2 text-[2.3cqw] leading-tight font-semibold break-words">
      {children}
    </p>
  </>
);
