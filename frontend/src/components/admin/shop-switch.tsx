"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/field";
import {
  turnShopOff,
  turnShopOn,
  type AdminShopDetails,
} from "@/lib/admin-api";
import { showError, showSuccess } from "@/lib/notify";
import { formatFullDate } from "@/lib/time";

/**
 * Turns a shop off or on again (user request, 2026-12-22: a shop that should not be on AddaPass).
 * Nothing is deleted. The reason is for the admin only.
 */
export function ShopSwitch({
  shop,
  onChanged,
}: {
  shop: AdminShopDetails;
  onChanged: () => void;
}) {
  const [isAsking, setIsAsking] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const isOff = shop.turnedOffAt !== null;

  async function change() {
    if (!isOff && !reason.trim()) return showError("Enter a reason.");
    setBusy(true);
    try {
      if (isOff) await turnShopOn(shop.id);
      else await turnShopOff(shop.id, reason.trim());
      setIsAsking(false);
      setReason("");
      showSuccess(
        isOff ? `${shop.name} is on again.` : `${shop.name} is turned off.`,
      );
      onChanged();
    } catch (err) {
      showError(err);
    }
    setBusy(false);
  }

  return (
    <>
      <ConfirmDialog
        isOpen={isAsking}
        title={isOff ? "Turn the shop on again?" : "Turn this shop off?"}
        confirmLabel={isOff ? "Turn on" : "Turn off"}
        confirmVariant={isOff ? "dark" : "danger"}
        busy={busy}
        onConfirm={change}
        onClose={() => setIsAsking(false)}
      >
        {isOff ? (
          <>
            Everything works again as before: the owner app, the counter QR,
            scans, cards and alerts.
          </>
        ) : (
          <div className="space-y-3">
            <p>
              The owner sees only &quot;Your shop is turned off&quot;. The
              counter QR, scans, joining and alerts stop, and customers no
              longer see this card. Nothing is deleted: you can turn it on
              again.
            </p>
            <TextField
              label="Reason"
              hint="Only you see it, here and in Activity."
              maxLength={200}
              value={reason}
              onChange={setReason}
            />
          </div>
        )}
      </ConfirmDialog>

      {isOff ? (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-red-800">
              Turned off on {formatFullDate(shop.turnedOffAt!)}
            </p>
            {shop.turnedOffReason && (
              <p className="mt-0.5 text-[13px] break-words text-red-700">
                Reason: {shop.turnedOffReason}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsAsking(true)}
            className="min-h-10 shrink-0 cursor-pointer rounded-xl bg-[#2d2521] px-4 text-sm font-semibold text-white hover:bg-[#1c1613] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
          >
            Turn on again
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsAsking(true)}
          className="min-h-10 cursor-pointer rounded-xl border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        >
          Turn off shop
        </button>
      )}
    </>
  );
}
