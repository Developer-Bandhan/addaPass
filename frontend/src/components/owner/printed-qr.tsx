"use client";

import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Button, buttonClass } from "@/components/ui/button";
import { ShopLogo } from "@/components/shop-logo";
import { usesMode } from "@/lib/owner-api";
import { visitsText } from "@/lib/rewards";
import { useOwner } from "./owner-context";
import { PageHeader } from "./page-header";

/** The QR that never changes, to print for the counter. Only for shops that accept visits. */
export function PrintedQr() {
  const { shop } = useOwner();

  if (!usesMode(shop, "approve")) {
    return (
      <div className="stagger space-y-4">
        <PageHeader title="Printed QR" />
        <p className="text-sm text-stone-600">
          Your shop uses the changing QR on a screen. To use a printed QR, change it in Settings first.
        </p>
        <Link href="/owner/app-settings" className={`${buttonClass()} w-full`}>
          Open Settings
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="mb-5 space-y-3 print:hidden">
        <PageHeader title="Printed QR" />
        <p className="text-sm text-stone-600">
          Print this and put it on your counter. It never changes, so you print it once.
        </p>
        <Button onClick={() => window.print()} className="w-full">
          Print
        </Button>
      </div>

      <section className="mx-auto flex flex-col items-center rounded-3xl border border-stone-200 bg-white px-6 py-8 text-center text-stone-900 print:min-h-[290mm] print:justify-center print:rounded-none print:border-0 print:px-[20mm]">
        <ShopLogo name={shop.name} url={shop.logoUrl} className="h-16 w-16 rounded-2xl print:h-28 print:w-28" />
        <h2 className="mt-3 text-2xl leading-tight font-extrabold tracking-tight text-balance break-words print:text-5xl">
          {shop.name}
        </h2>
        <p className="mt-4 text-lg font-bold print:mt-8 print:text-3xl">Scan when you pay</p>
        {/* The white margin is needed for scanning, so it is part of the image. */}
        <QRCodeSVG
          value={`${window.location.origin}/s/${shop.id}`}
          marginSize={2}
          level="M"
          title="QR code for customers to scan"
          className="my-3 h-auto w-full max-w-72 print:max-w-[125mm]"
        />
        <p className="text-base text-stone-700 print:text-2xl">After {visitsText(shop)} get</p>
        <p className="mt-1 text-2xl leading-tight font-extrabold text-balance break-words text-brand print:text-5xl">
          {shop.rewardText} FREE
        </p>
        <p className="mt-4 text-xs text-stone-500 print:mt-8 print:text-base">
          Please turn on location on your phone. Powered by AddaPass
        </p>
      </section>
    </>
  );
}
