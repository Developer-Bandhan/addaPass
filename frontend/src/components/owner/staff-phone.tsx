"use client";

import { QRCodeSVG } from "qrcode.react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiError } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import {
  createStaffLink,
  getCounterDevices,
  isStaffLinkUsed,
  type Branch,
  type CounterDevices,
} from "@/lib/owner-api";
import { useOwner } from "./owner-context";
import { ReplacePhoneDialog } from "./replace-phone-dialog";

const CHECK_MS = 3000;

/** Sets up a phone for the staff of a branch. The owner never logs in on it: it opens a link that works once. */
export function StaffPhone({ branch }: { branch: Branch }) {
  const { shop } = useOwner();
  const [step, setStep] = useState<"replace" | "link" | null>(null);
  const [busy, setBusy] = useState(false);
  // These stay set while a dialog closes, so its text does not vanish.
  const [phones, setPhones] = useState<CounterDevices>({ devices: [], limit: 1 });
  const [link, setLink] = useState<{ id: string; url: string; minutes: number } | null>(null);

  async function make(replaceId: string | null) {
    setBusy(true);
    try {
      const { id, path, minutes } = await createStaffLink(shop.id, { branchId: branch.id, replaceId });
      setLink({ id, url: window.location.origin + path, minutes });
      setStep("link");
    } catch (err) {
      try {
        if (!(err instanceof ApiError && err.code === "COUNTER_LIMIT")) throw err;
        setPhones(await getCounterDevices(shop.id));
        setStep("replace");
      } catch (problem) {
        setStep(null); // messages appear behind an open dialog
        showError(problem);
      }
    }
    setBusy(false);
  }

  // Closes by itself when the other phone is ready.
  const waitingFor = step === "link" ? link?.id : undefined;
  useEffect(() => {
    if (!waitingFor) return;
    let active = true;
    const timer = setInterval(() => {
      isStaffLinkUsed(shop.id, waitingFor).then(
        (isUsed) => {
          if (!active || !isUsed) return;
          setStep(null);
          showSuccess(`The staff phone of ${branch.name} is ready.`);
        },
        () => {}, // tries again in a moment
      );
    }, CHECK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [waitingFor, shop.id, branch.name]);

  async function share() {
    if (!link) return;
    try {
      if (navigator.share) await navigator.share({ url: link.url });
      else {
        await navigator.clipboard.writeText(link.url);
        setStep(null);
        showSuccess("Link copied. Open it on the staff phone.");
      }
    } catch {
      // The owner closed the share menu. The QR is still there.
    }
  }

  return (
    <div className="mt-4 space-y-2 border-t border-stone-100 pt-4">
      <Button variant="secondary" busy={busy && step === null} onClick={() => make(null)} className="w-full">
        Add a staff phone
      </Button>
      <p className="text-xs leading-snug text-stone-600">
        {branch.visitMode === "approve"
          ? "Your staff accept visits and give free items of this branch on their phone, without your login. They see nothing else."
          : "A phone in this branch shows the counter QR, without your login. It opens nothing else."}{" "}
        You can stop it in Edit shop.
      </p>

      <ReplacePhoneDialog
        isOpen={step === "replace"}
        title={`Add a staff phone for ${branch.name}?`}
        confirmLabel="Add phone"
        phones={phones}
        busy={busy}
        onConfirm={make}
        onClose={() => setStep(null)}
      />
      <ConfirmDialog
        isOpen={step === "link"}
        title={`Scan this with the phone of ${branch.name}`}
        confirmLabel="Share link"
        confirmVariant="dark"
        onConfirm={share}
        onClose={() => setStep(null)}
      >
        {link && (
          <>
            <QRCodeSVG
              value={link.url}
              marginSize={2}
              title="QR code for the staff phone to scan"
              className="mx-auto h-auto w-full max-w-56"
            />
            <p>It works for one phone and for {link.minutes} minutes. Show it only to your staff.</p>
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
