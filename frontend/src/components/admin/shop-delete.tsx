"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/field";
import { deleteShop, type AdminShopDetails } from "@/lib/admin-api";
import { showError, showSuccess } from "@/lib/notify";

const simple = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Deletes a shop for good (user request, 2026-12-31: shops that friends made to try the app).
 * The admin types the shop's name first, because this cannot be undone.
 */
export function ShopDelete({ shop }: { shop: AdminShopDetails }) {
  const router = useRouter();
  const [isAsking, setIsAsking] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  function close() {
    setIsAsking(false);
    setName("");
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteShop(shop.id);
      close();
      showSuccess(`${shop.name} is deleted.`);
      router.replace("/admin/shops");
    } catch (err) {
      close(); // messages appear behind an open dialog
      showError(err);
    }
    setBusy(false);
  }

  return (
    <>
      <ConfirmDialog
        isOpen={isAsking}
        title={`Delete ${shop.name}?`}
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={busy}
        confirmDisabled={simple(name) !== simple(shop.name)}
        onConfirm={remove}
        onClose={close}
      >
        <div className="space-y-3">
          <p>
            The shop and everything in it are deleted for good: {shop.members}{" "}
            {shop.members === 1 ? "card" : "cards"}, {shop.visits}{" "}
            {shop.visits === 1 ? "visit" : "visits"}, free items and offers.
            This cannot be undone.
          </p>
          <TextField
            label="Type the shop's name to delete it"
            placeholder={shop.name}
            autoComplete="off"
            value={name}
            onChange={setName}
          />
        </div>
      </ConfirmDialog>
      <button
        type="button"
        onClick={() => setIsAsking(true)}
        className="min-h-10 cursor-pointer rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
      >
        Delete shop
      </button>
    </>
  );
}
