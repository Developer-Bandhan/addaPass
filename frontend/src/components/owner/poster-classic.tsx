"use client";

import { Anton, Caveat_Brush } from "next/font/google";
import { useRef, type ReactNode } from "react";
import type { Shop } from "@/lib/owner-api";
import { foodKind, type PosterSettings, type PosterText, type PosterTexts } from "@/lib/poster";
import type { PosterPart } from "./poster-editor";
import {
  Editable,
  hasText,
  LogoBadge,
  PAPER,
  PhotoButton,
  Stamps,
  useTooLong,
  type OnEdit,
  type SheetProps,
} from "./poster-parts";
import { FOOD_DRAWING, OwnPhoto } from "./poster-food";
import { hasBackground, PosterPhoto } from "./poster-photo";

const headline = Anton({ weight: "400", subsets: ["latin"] });
const brush = Caveat_Brush({ weight: "400", subsets: ["latin"] });

/** Text size by length, so a short name is big and a long one still fits. */
const sizeFor = (text: string, sizes: [number, string][], smallest: string) =>
  sizes.find(([length]) => text.length <= length)?.[1] ?? smallest;

/** Biggest first. */
const OFFER_SIZES = ["text-[10.4cqw]", "text-[9.2cqw]", "text-[7.4cqw]", "text-[5.6cqw]"];

/** Light and dark side, with the food on the line between them. */
export function PosterClassic({ shop, logoUrl, texts, poster, onTooLong, onEdit }: SheetProps) {
  const visits = shop.visitsRequired;
  const content = useRef<HTMLDivElement>(null);

  useTooLong(content, onTooLong);

  const nameSize = sizeFor(
    texts.shopName,
    [[16, "text-[4.8cqw]"], [36, "text-[3.4cqw]"]],
    "text-[2.5cqw]",
  );
  // The longer of the two lines decides the size of both.
  const offerSize = OFFER_SIZES[
    Math.max(
      texts.offerTop.length <= 12 ? 0 : texts.offerTop.length <= 13 ? 1 : texts.offerTop.length <= 17 ? 2 : 3,
      texts.offerMain.length <= 18 ? 0 : texts.offerMain.length <= 34 ? 2 : 3,
    )
  ];
  const has = (...keys: PosterText[]) => hasText(texts, ...keys);
  const steps = (
    [
      { part: "step1", title: "step1Title", text: "step1Text" },
      { part: "step2", title: "step2Title", text: "step2Text" },
      { part: "step3", title: "step3Title", text: "step3Text" },
    ] as const
  ).map((step) => ({ ...step, isShown: has(step.title, step.text) }));

  return (
    <div className="@container">
      <article className={`${PAPER} bg-[#f6f0e5] text-[#201812]`}>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-y-0 right-0 left-[63.6cqw] bg-[#201913]" />
          <PosterPicture shop={shop} poster={poster} />
          <PhotoButton onEdit={onEdit} className="top-3 right-3" />

          <div
            ref={content}
            className="relative flex h-full w-[62.7cqw] flex-col justify-between py-[5.5cqw] pl-[5.7cqw]"
          >
            <div className="flex w-[55cqw] items-center gap-[2cqw]">
              <Editable part="logo" pencil="corner" className="shrink-0" onEdit={onEdit}>
                <LogoBadge name={shop.name} logoUrl={logoUrl} />
              </Editable>
              <Editable part="name" isEmpty={!has("shopName")} className="min-w-0" onEdit={onEdit}>
                <p
                  className={`${headline.className} line-clamp-3 border-y-[0.25cqw] border-[#d08a35] py-[1.2cqw] leading-[1.15] break-words uppercase ${nameSize}`}
                >
                  {texts.shopName}
                </p>
              </Editable>
            </div>

            <div>
              <Editable
                part="offer"
                isEmpty={!has("offerTop", "offerMain", "offerFree")}
                className="w-[57cqw]"
                onEdit={onEdit}
              >
                <p className={`${headline.className} leading-[1.06] break-words uppercase ${offerSize}`}>
                  {has("offerTop") && <span className="block">{texts.offerTop}</span>}
                  {texts.offerMain}{" "}
                  {has("offerFree") && (
                    <span
                      className={`${brush.className} relative mt-[0.12em] inline-block -rotate-3 px-[0.35em] text-[max(1em,8cqw)] leading-none`}
                    >
                      <BrushStroke />
                      <span className="relative">{texts.offerFree}</span>
                    </span>
                  )}
                </p>
              </Editable>
              <div className="mt-[3cqw] w-[44cqw]">
                <Editable part="about" isEmpty={!has("about")} onEdit={onEdit}>
                  <p className="text-[2.75cqw] leading-[1.25] break-words">{texts.about}</p>
                </Editable>
              </div>
            </div>

            <div>
              <Title part="stamps" name="stampsTitle" texts={texts} onEdit={onEdit} />
              <div className="mt-[1.6cqw]">
                <Stamps
                  shop={shop}
                  columns={visits <= 10 ? 5 : visits <= 21 ? 7 : 8}
                  size={visits <= 5 ? 7.2 : visits <= 10 ? 6.4 : visits <= 21 ? 4.6 : 4}
                />
              </div>
            </div>

            <div>
              <Title part="steps" name="stepsTitle" texts={texts} onEdit={onEdit} />
              <ol className="mt-[1.6cqw] space-y-[2.2cqw]">
                {steps.map((step, i) => (
                  <li key={step.part} className={step.isShown ? "" : "print:hidden"}>
                    <Editable part={step.part} isEmpty={!step.isShown} className="w-fit" onEdit={onEdit}>
                      <Step
                        // A hidden step does not leave a gap in the numbers.
                        number={steps.slice(0, i + 1).filter((s) => s.isShown).length}
                        title={texts[step.title]}
                        text={texts[step.text]}
                      />
                    </Editable>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* QR to join without a visit. Hidden (owner decision): two QR codes confused customers.
            To show it again, import QRCodeSVG from "qrcode.react". The page /s/{shopId} still works.
        <QRCodeSVG
          value={`${window.location.origin}/s/${shop.id}`}
          marginSize={2}
          level="Q"
          title="QR code to join"
          className="h-auto w-[52cqw]"
        />
        */}

        <Editable part="strip" isEmpty={!has("strip")} pencil="inside" onEdit={onEdit}>
          <p className="bg-[#eeddc5] px-[3cqw] py-[1.6cqw] text-center text-[2.7cqw] leading-tight font-semibold break-words">
            {texts.strip}
          </p>
        </Editable>

        <div className="flex items-center justify-between gap-[3cqw] bg-[#221914] px-[5.7cqw] pt-[2.4cqw] pb-[3.4cqw] text-[#f6f0e5]">
          <div className="min-w-0 flex-1">
            <Editable
              part="visit"
              isEmpty={!has("visitTitle", "visitText")}
              className="w-fit max-w-[90%]"
              onEdit={onEdit}
            >
              <FooterText title={texts.visitTitle}>{texts.visitText}</FooterText>
            </Editable>
          </div>
          <div className={`${FOOTER_LINE} ${has("callTitle", "callText") ? "" : "print:hidden"}`}>
            <Editable
              part="call"
              isEmpty={!has("callTitle", "callText")}
              pencil="corner"
              onEdit={onEdit}
            >
              <FooterText title={texts.callTitle}>{texts.callText}</FooterText>
            </Editable>
          </div>
          <div className={FOOTER_LINE}>
            <FooterText title="Powered by:">AddaPass Loyalty</FooterText>
          </div>
        </div>
      </article>
    </div>
  );
}

/** The owner's photo, or the momo picture for momo shops, or a drawing for other shops. */
function PosterPicture({ shop, poster }: { shop: Shop; poster: PosterSettings }) {
  if (poster.photoUrl && !hasBackground(poster.photoUrl)) {
    return <OwnPhoto poster={poster} className="absolute right-[1.5cqw] bottom-[9cqw] h-[62cqw] w-[42cqw]" />;
  }
  if (poster.photoUrl) {
    return (
      <div className="absolute inset-y-0 right-0 w-[36.4cqw]">
        <PosterPhoto url={poster.photoUrl} x={poster.photoX} size={poster.photoSize} />
      </div>
    );
  }
  const kind = foodKind(shop);
  if (kind === "momo") {
    return (
      // Cut to fit the line between the light and the dark side, so its place must not change.
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/poster/momo.webp" alt="" className="absolute right-0 bottom-[1cqw] w-[54.86cqw]" />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={FOOD_DRAWING[kind]} alt="" className="absolute right-[1.5cqw] bottom-[9cqw] w-[42cqw] drop-shadow-[-0.6cqw_1cqw_1cqw_rgba(30,15,5,0.4)]" />
  );
}

/** Yellow paint behind the word "Free!". */
function BrushStroke() {
  return (
    <svg
      viewBox="0 0 200 80"
      preserveAspectRatio="none"
      className="absolute inset-x-0 -inset-y-[0.06em] h-[calc(100%+0.12em)] w-full"
      aria-hidden="true"
    >
      <path
        fill="#e9b040"
        d="M4 14 12 8l-4-3 40 1 60-4 50 2 38-3-3 7 5 4-4 9 4 12-5 10 3 13-4 8 2 9-30 2-50-1-60 4-46-1 3-4-9-3 4-9-5-12 4-10-4-11Z"
      />
    </svg>
  );
}

interface TitleProps {
  part: PosterPart;
  name: PosterText;
  texts: PosterTexts;
  onEdit?: OnEdit;
}

const Title = ({ part, name, texts, onEdit }: TitleProps) => (
  <Editable
    part={part}
    isEmpty={!texts[name].trim()}
    className="w-fit max-w-[46cqw]"
    onEdit={onEdit}
  >
    <p className="text-[2.9cqw] leading-tight font-bold break-words">{texts[name]}</p>
  </Editable>
);

function Step({ number, title, text }: { number: number; title: string; text: string }) {
  return (
    <div className="flex gap-[2cqw]">
      <span className="flex h-[3.5cqw] w-[3.5cqw] shrink-0 items-center justify-center rounded-full bg-[#201812] text-[2.2cqw] font-bold text-white">
        {number}
      </span>
      <div className="max-w-[37cqw] min-w-0">
        <p className="text-[2.6cqw] leading-[3.5cqw] font-bold break-words uppercase">{title}</p>
        <p className="text-[2.15cqw] leading-snug break-words">{text}</p>
      </div>
    </div>
  );
}

const FOOTER_LINE = "max-w-[30cqw] shrink-0 border-l-[0.2cqw] border-[#d9a566] pl-[3cqw]";

const FooterText = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <p className="text-[1.8cqw] leading-tight font-semibold break-words text-[#d9a566] uppercase">{title}</p>
    <p className="mt-[0.3cqw] line-clamp-2 text-[2.2cqw] leading-tight break-words">{children}</p>
  </>
);
