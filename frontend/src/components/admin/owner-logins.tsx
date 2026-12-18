"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { logoutShopOwner } from "@/lib/admin-api";
import { showError, showSuccess } from "@/lib/notify";

interface Props {
  shopId: string;
  ownerName: string;
  /** Phones where the owner is logged in */
  count: number;
  onChanged: () => void;
}

/** How many phones the owner uses, and a way out when one is lost. */
export function OwnerLogins({ shopId, ownerName, count, onChanged }: Props) {
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function logOut() {
    setBusy(true);
    try {
      await logoutShopOwner(shopId);
      setIsAsking(false);
      showSuccess(`${ownerName} is logged out on all phones.`);
      onChanged();
    } catch (err) {
      setIsAsking(false);
      showError(err);
    }
    setBusy(false);
  }

  return (
    <>
      <ConfirmDialog
        isOpen={isAsking}
        title="Log the owner out?"
        confirmLabel="Log out"
        confirmVariant="danger"
        busy={busy}
        onConfirm={logOut}
        onClose={() => setIsAsking(false)}
      >
        {ownerName} will be logged out on all phones, for example when a phone was lost. They log in
        again with their number. Their shop and customers stay the same.
      </ConfirmDialog>
      <span className="inline-flex items-center gap-2">
        {count === 0 ? "None" : `${count} phone${count === 1 ? "" : "s"}`}
        {count > 0 && (
          <button
            type="button"
            onClick={() => setIsAsking(true)}
            className="cursor-pointer rounded-md font-semibold text-red-700 underline underline-offset-2 hover:text-red-800 focus-visible:outline-2 focus-visible:outline-stone-900"
          >
            Log out
          </button>
        )}
      </span>
    </>
  );
}
