"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { redeem, type BranchChoice, type PublicShop } from "@/lib/customer-api";
import { getPosition, type Position } from "@/lib/location";
import { hideMessage, showError } from "@/lib/notify";
import { BranchQuestion } from "./branch-question";

/**
 * Redeems with the counter QR that was scanned a moment ago, so no second scan is needed.
 * With a printed QR no scan is needed at all. A shop with more branches then needs the location.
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
  /** The location fits more than one branch. */
  const [question, setQuestion] = useState<{ position: Position; branches: BranchChoice[]; isOpen: boolean } | null>(null);
  const needsLocation = !qrToken && shop.hasBranches === true;
  const closeQuestion = () => setQuestion((old) => old && { ...old, isOpen: false });

  async function takeItem(known?: Position, branchId?: string) {
    setBusy(true);
    try {
      const position = known ?? (needsLocation ? await getPosition() : undefined);
      const answer = await redeem(shop.id, { token: qrToken, position, branchId });
      if (answer.redemption) {
        hideMessage(); // the error of an earlier try
        router.push(`/c/free/${answer.redemption.id}`);
        closeQuestion();
      } else if (position) {
        setQuestion({ position, branches: answer.branches, isOpen: true });
      }
    } catch (err) {
      closeQuestion(); // messages appear behind an open dialog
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
        onConfirm={() => takeItem()}
        onClose={() => setIsAsking(false)}
      >
        {qrToken
          ? "You get a ticket to show at the shop. It stays in My cards until you get your item."
          : "The shop sees your ticket in its list. It stays in My cards until you get your item."}
        {needsLocation && " Do this at the shop: your phone will ask for your location, to find the branch."}
      </ConfirmDialog>

      <BranchQuestion
        isOpen={question?.isOpen ?? false}
        branches={question?.branches ?? []}
        confirmLabel="Take it now"
        busy={busy}
        onConfirm={(branchId) => question && takeItem(question.position, branchId)}
        onClose={closeQuestion}
      />
    </>
  );
}
