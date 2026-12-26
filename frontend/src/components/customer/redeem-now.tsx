"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { redeem, type PublicShop } from "@/lib/customer-api";
import { hideMessage, showError } from "@/lib/notify";

/**
 * Redeems with the counter QR that was scanned a moment ago, so no second scan is needed.
 * At a shop with a printed QR no scan is needed at all.
 * The button is made for the dark card.
 */
interface Props {
  shop: PublicShop;
  /** The gift that is ready */
  rewardText: string;
  qrToken?: string;
}

export function RedeemNow({ shop, rewardText, qrToken }: Props) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function takeItem() {
    setBusy(true);
    try {
      const redemption = await redeem(shop.id, qrToken);
      hideMessage(); // the error of an earlier try
      router.push(`/c/free/${redemption.id}`);
    } catch (err) {
      showError(err);
    }
    // Also after success: Next.js keeps this page in memory and may show it again.
    setBusy(false);
    setIsAsking(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsAsking(true)}
        className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#f5efe8] px-4 text-[15px] font-semibold text-[#1f1a17] transition-all hover:bg-white active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Icon name="gift" className="h-5 w-5" />
        Redeem
      </button>

      <ConfirmDialog
        isOpen={isAsking}
        title={`Take your free ${rewardText} now?`}
        confirmLabel="Take it now"
        confirmVariant="dark"
        busy={busy}
        onConfirm={takeItem}
        onClose={() => setIsAsking(false)}
      >
        {shop.visitMode === "approve"
          ? "The shop sees your ticket in its list. It stays in My cards until you get your item."
          : "You get a ticket to show at the shop. It stays in My cards until you get your item."}
      </ConfirmDialog>
    </>
  );
}
