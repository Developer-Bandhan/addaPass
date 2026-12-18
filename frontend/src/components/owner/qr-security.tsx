"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { showError, showSuccess } from "@/lib/notify";
import { replaceQrSecret } from "@/lib/owner-api";
import { useOwner } from "./owner-context";

export function QrSecurity() {
  const { shop } = useOwner();
  const [isAsking, setIsAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  async function replace() {
    setBusy(true);
    try {
      await replaceQrSecret(shop.id);
      showSuccess("Done. Your counter screen shows the new QR within 30 seconds.");
    } catch (err) {
      showError(err);
    }
    setBusy(false);
    setIsAsking(false);
  }

  return (
    <section className="space-y-4 rounded-3xl border border-[#f3c2a4] bg-gradient-to-br from-[#fff8f3] to-[#ffefe3] p-5 shadow-2xs">
      <ConfirmDialog
        isOpen={isAsking}
        title="Make a new QR code?"
        confirmLabel="Make new"
        busy={busy}
        onConfirm={replace}
        onClose={() => setIsAsking(false)}
      >
        The old one stops working at once. Your counter screen shows the new one within 30 seconds.
      </ConfirmDialog>

      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-brand shadow-2xs">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M10 2.75 4 5.25v4.5c0 3.7 2.55 6.85 6 7.75 3.45-.9 6-4.05 6-7.75v-4.5l-6-2.5Z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" d="m7.75 10.25 1.5 1.5 3-3.25" />
          </svg>
        </span>
        <div>
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Counter QR security</h2>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">
            If you think someone is misusing your counter QR, make a new one. Your
            customers&apos; counts stay the same.
          </p>
        </div>
      </div>

      <Button variant="secondary" onClick={() => setIsAsking(true)} className="w-full">
        Make new QR code
      </Button>
    </section>
  );
}
