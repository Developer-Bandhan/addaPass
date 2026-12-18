"use client";

import { Anton, Caveat_Brush } from "next/font/google";
import { useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import type { Shop } from "@/lib/owner-api";
import { PageHeader } from "./page-header";
import { useOwner } from "./owner-context";

const headline = Anton({ weight: "400", subsets: ["latin"] });
const brush = Caveat_Brush({ weight: "400", subsets: ["latin"] });

/** Text size by length, so a short name is big and a long one still fits. */
const sizeFor = (text: string, sizes: [number, string][], smallest: string) =>
  sizes.find(([length]) => text.length <= length)?.[1] ?? smallest;

export function Poster() {
  const { shop } = useOwner();
  const [photo, setPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo);
  }, [photo]);

  function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) setPhoto(URL.createObjectURL(file));
    event.target.value = ""; // lets the same file be chosen again
  }

  return (
    <>
      <div className="stagger mb-6 space-y-3 print:hidden">
        <PageHeader title="Wall poster" />
        <p className="text-sm text-stone-600">
          Print it and put it on your wall, so customers know about the free item. If you change the
          free item or the number of visits, print a new one.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label
            className={`${buttonClass("secondary")} px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand`}
          >
            Use my photo
            <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
          </label>
          <Button onClick={() => window.print()}>Print</Button>
        </div>
      </div>

      <PosterSheet shop={shop} photo={photo} />
    </>
  );
}

/** One A4 page. Sizes are in cqw (poster width), so the paper looks the same as the preview. */
function PosterSheet({ shop, photo }: { shop: Shop; photo: string | null }) {
  const visits = shop.visitsRequired;
  const nameSize = sizeFor(
    shop.name,
    [[16, "text-[4.8cqw]"], [36, "text-[3.4cqw]"]],
    "text-[2.5cqw]",
  );
  const offerSize = sizeFor(
    shop.rewardText,
    [[14, visits < 10 ? "text-[10.4cqw]" : "text-[9.2cqw]"], [30, "text-[7.4cqw]"]],
    "text-[5.6cqw]",
  );

  return (
    <div className="@container">
      <article className="relative flex aspect-[210/297] flex-col overflow-hidden bg-[#f6f0e5] text-[#201812] shadow-[0_14px_34px_-16px_rgba(28,25,23,0.4)] print:aspect-[210/296] print:shadow-none print:[print-color-adjust:exact]">
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-y-0 right-0 left-[63.6cqw] bg-[#201913]" />
          <PosterPicture shop={shop} photo={photo} />

          <div className="relative flex h-full flex-col justify-between py-[5.5cqw] pl-[5.7cqw]">
            <div className="flex w-[55cqw] items-center gap-[2cqw]">
              <LogoBadge shop={shop} />
              <p
                className={`${headline.className} line-clamp-3 min-w-0 border-y-[0.25cqw] border-[#d08a35] py-[1.2cqw] leading-[1.15] break-words uppercase ${nameSize}`}
              >
                {shop.name}
              </p>
            </div>

            <div>
              <p
                className={`${headline.className} w-[57cqw] leading-[1.06] break-words uppercase ${offerSize}`}
              >
                <span className="whitespace-nowrap">Come {visits} times</span>
                <br />
                Get {shop.rewardText}{" "}
                <span
                  className={`${brush.className} relative mt-[0.12em] inline-block -rotate-3 px-[0.35em] text-[max(1em,8cqw)] leading-none`}
                >
                  <BrushStroke />
                  <span className="relative">Free!</span>
                </span>
              </p>
              <p className="mt-[3cqw] w-[44cqw] text-[2.75cqw] leading-[1.25]">
                Fill your loyalty card with every visit and claim your free item. Made with love.
              </p>
            </div>

            <div>
              <Title>Your {visits}-Stamp Reward Track:</Title>
              <Stamps visits={visits} gifts={shop.extraRewards.map((gift) => gift.visits)} />
            </div>

            <div>
              <Title>How It Works:</Title>
              <ol className="mt-[1.6cqw] space-y-[2.2cqw]">
                <Step number={1} title="Pay" text="Buy something at our shop" />
                <Step number={2} title="Scan" text="Scan the counter QR with your phone" />
                <Step
                  number={3}
                  title="Collect visits"
                  text={
                    shop.extraRewards.length > 0
                      ? `Gifts on the way, and your item is free at ${visits} visits!`
                      : `Get ${visits} visits and your item is free!`
                  }
                />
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

        <p className="relative bg-[#eeddc5] py-[1.6cqw] text-center text-[2.7cqw] leading-tight font-semibold">
          👉 Ask for the QR code at the counter. No app download needed! 👈
        </p>

        <div className="flex items-center justify-between gap-[3cqw] bg-[#221914] px-[5.7cqw] pt-[2.4cqw] pb-[3.4cqw] text-[#f6f0e5]">
          <FooterItem title="Visit us:">{shop.name}</FooterItem>
          {shop.phone && (
            <FooterItem title="Call us:" hasLine>
              +91 {shop.phone}
            </FooterItem>
          )}
          <FooterItem title="Powered by:" hasLine>
            AddaPass Loyalty
          </FooterItem>
        </div>
      </article>
    </div>
  );
}

/** The owner's photo, or the momo picture for momo shops, or a big symbol for other shops. */
function PosterPicture({ shop, photo }: { shop: Shop; photo: string | null }) {
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        className="absolute inset-y-0 right-0 h-full w-[36.4cqw] object-cover"
      />
    );
  }
  const words = `${shop.rewardText} ${shop.name}`;
  if (/momo/i.test(words)) {
    return (
      // Cut to fit the line between the light and the dark side, so its place must not change.
      // eslint-disable-next-line @next/next/no-img-element
      <img src="/poster/momo.webp" alt="" className="absolute right-0 bottom-[1cqw] w-[54.86cqw]" />
    );
  }
  return (
    <div
      className="absolute inset-y-0 right-0 flex w-[36.4cqw] items-center justify-center bg-[radial-gradient(circle,#7c3a14_0%,#201913_65%)] text-[24cqw]"
      aria-hidden="true"
    >
      {/\b(tea|chai|cha|coffee)\b/i.test(words) ? "☕" : "🍽️"}
    </div>
  );
}

/** The shop's logo, or its first letter, inside a round stamp. */
function LogoBadge({ shop }: { shop: Shop }) {
  return (
    <svg viewBox="0 0 100 100" className="h-[13cqw] w-[13cqw] shrink-0" aria-hidden="true">
      <defs>
        <clipPath id="badge-logo">
          <circle cx="50" cy="50" r="28" />
        </clipPath>
        <path id="badge-top" d="M 15 50 A 35 35 0 0 1 85 50" />
        <path id="badge-bottom" d="M 9.5 50 A 40.5 40.5 0 0 0 90.5 50" />
      </defs>
      <circle cx="50" cy="50" r="48" fill="#fffaf1" stroke="#201812" strokeWidth="1.6" />
      <circle cx="50" cy="50" r="29" fill={shop.logoUrl ? "#fff" : "#c2410c"} stroke="#201812" strokeWidth="1.2" />
      {shop.logoUrl ? (
        <image
          href={shop.logoUrl}
          x="22"
          y="22"
          width="56"
          height="56"
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#badge-logo)"
        />
      ) : (
        <text x="50" y="61" textAnchor="middle" fontSize="32" fontWeight="700" fill="#fff">
          {[...shop.name.trim()][0]?.toUpperCase()}
        </text>
      )}
      <g fontSize="10" fontWeight="700" fill="#201812" textAnchor="middle">
        <text letterSpacing="1">
          <textPath href="#badge-top" startOffset="50%">ADDAPASS</textPath>
        </text>
        <text fontSize="8.5" letterSpacing="0.4">
          <textPath href="#badge-bottom" startOffset="50%">LOYALTY REWARDS</textPath>
        </text>
      </g>
    </svg>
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

const Title = ({ children }: { children: ReactNode }) => (
  <p className="text-[2.9cqw] leading-tight font-bold">{children}</p>
);

/** A picture of the loyalty card: one circle for each visit, the last one is the gift. */
function Stamps({ visits, gifts }: { visits: number; gifts: number[] }) {
  const columns = visits <= 10 ? 5 : 7;
  const size = visits <= 5 ? 7.2 : visits <= 10 ? 6.4 : 4.6;
  return (
    <div
      className="mt-[1.6cqw] grid gap-[1.3cqw]"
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

function Step({ number, title, text }: { number: number; title: string; text: string }) {
  return (
    <li className="flex gap-[2cqw]">
      <span className="flex h-[3.5cqw] w-[3.5cqw] shrink-0 items-center justify-center rounded-full bg-[#201812] text-[2.2cqw] font-bold text-white">
        {number}
      </span>
      <div className="w-[37cqw]">
        <p className="text-[2.6cqw] leading-[3.5cqw] font-bold uppercase">{title}</p>
        <p className="text-[2.15cqw] leading-snug">{text}</p>
      </div>
    </li>
  );
}

function FooterItem(props: { title: string; hasLine?: boolean; children: ReactNode }) {
  return (
    <div
      className={`min-w-0 ${props.hasLine ? "shrink-0 border-l-[0.2cqw] border-[#d9a566] pl-[3cqw]" : "flex-1"}`}
    >
      <p className="text-[1.8cqw] leading-tight font-semibold text-[#d9a566] uppercase">{props.title}</p>
      <p className="mt-[0.3cqw] line-clamp-2 text-[2.2cqw] leading-tight break-words">{props.children}</p>
    </div>
  );
}
