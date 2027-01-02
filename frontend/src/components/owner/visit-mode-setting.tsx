"use client";

import Link from "next/link";
import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { ApiError } from "@/lib/api";
import { getPosition } from "@/lib/location";
import { showError, showSuccess } from "@/lib/notify";
import { MAIN_BRANCH, saveBranch, type Branch, type VisitMode } from "@/lib/owner-api";
import { BranchChip } from "./branch-chip";
import { useOwner } from "./owner-context";
import { StaffPhone } from "./staff-phone";
import { VisitRadius } from "./visit-radius";

const MODES: { value: VisitMode; label: string; text: string }[] = [
  {
    value: "counter",
    label: "Changing QR on a screen",
    text: "A phone on your counter shows a QR that changes every 30 seconds. A scan counts at once.",
  },
  {
    value: "approve",
    label: "Printed QR, you accept",
    text: "One QR on paper. The customer must be at your shop, and a visit counts after you accept it.",
  },
];

/** A shop location that is more wrong than this would refuse customers who are there. */
const MAX_WRONG_M = 30;

async function shopLocation() {
  const { latitude, longitude, accuracy } = await getPosition();
  if (accuracy > MAX_WRONG_M) {
    throw new ApiError(
      0,
      "NOT_EXACT",
      "Your phone gave only a rough location. Turn on GPS, stand near the door and try again.",
    );
  }
  return { latitude, longitude };
}

/** Settings: how this shop counts visits. A shop with more branches picks the branch first. */
export function VisitModeSetting() {
  const { shop, setShop } = useOwner();
  const [busy, setBusy] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [branchId, setBranchId] = useState(MAIN_BRANCH);
  const branch = shop.branches.find(({ id }) => id === branchId) ?? shop.branches[0]!;
  const hasBranches = shop.branches.length > 1;
  const isApprove = branch.visitMode === "approve";

  type Change = Partial<Pick<Branch, "visitMode" | "location" | "visitRadius">>;
  const send = async (change: Change) =>
    setShop({ ...shop, branches: (await saveBranch(shop.id, branch.id, change)).branches });

  async function save(getChange: () => Promise<Change>, done: string) {
    setBusy(true);
    try {
      await send(await getChange());
      setIsAsking(false); // messages appear behind an open dialog
      showSuccess(done);
    } catch (err) {
      setIsAsking(false);
      showError(err);
    }
    setBusy(false);
  }

  function choose(visitMode: VisitMode) {
    if (busy || visitMode === branch.visitMode) return;
    if (visitMode === "approve" && !branch.location) return setIsAsking(true);
    save(async () => ({ visitMode }), "Changed. All cards and counts stay.");
  }

  const saveLocation = () =>
    save(
      async () => ({ location: await shopLocation(), visitMode: "approve" }),
      isApprove ? (hasBranches ? `Location of ${branch.name} saved.` : "Shop location saved.") : "Printed QR is on. Now print your QR.",
    );

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <h2 id="visit-mode" className="text-sm font-bold tracking-tight text-stone-900">
        How visits are counted
      </h2>
      <p className="mt-0.5 text-xs text-stone-600">You can change this at any time. Cards and counts stay.</p>
      {hasBranches && (
        <div className="mt-3">
          <BranchChip value={branch.id} onChange={setBranchId} onlyOne />
        </div>
      )}

      <div role="radiogroup" aria-labelledby="visit-mode" className="mt-3.5 space-y-2.5">
        {MODES.map(({ value, label, text }) => {
          const isSelected = value === branch.visitMode;
          return (
            <label
              key={value}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
                isSelected ? "border-brand bg-orange-50/60" : "border-stone-200 hover:bg-stone-50"
              }`}
            >
              <input
                type="radio"
                name="visitMode"
                checked={isSelected}
                disabled={busy}
                onChange={() => choose(value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                  isSelected ? "border-brand" : "border-stone-300"
                }`}
              >
                {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
              </span>
              <span>
                <span className="block text-sm font-semibold text-stone-900">{label}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-stone-600">{text}</span>
              </span>
            </label>
          );
        })}
      </div>

      {isApprove && branch.location && (
        <div className="animate-fade mt-4 space-y-3 border-t border-stone-100 pt-4">
          <div className="flex items-center gap-3">
            <Icon name="pin" className="h-5 w-5 shrink-0 text-stone-600" />
            <p className="min-w-0 flex-1 text-[13px] leading-snug text-stone-700">
              {hasBranches ? "Branch location" : "Shop location"} is saved.{" "}
              <a
                href={`https://www.google.com/maps?q=${branch.location.latitude},${branch.location.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-stone-900 underline underline-offset-2"
              >
                Check it on the map
              </a>
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => setIsAsking(true)}
              className="min-h-11 shrink-0 cursor-pointer rounded-lg px-2 text-[13px] font-semibold text-brand hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-brand"
            >
              Change
            </button>
          </div>
          <VisitRadius key={branch.id} saved={branch.visitRadius} onSave={(visitRadius) => send({ visitRadius })} />
          <Link href="/owner/qr" className={`${buttonClass("secondary")} w-full`}>
            <Icon name="qr" className="h-5 w-5" />
            Print your QR
          </Link>
          {hasBranches && (
            <p className="text-xs leading-snug text-stone-600">
              The same QR works in all branches that use the printed QR. The customer&apos;s location says which branch it
              is.
            </p>
          )}
        </div>
      )}

      {hasBranches && branch.isOpen && <StaffPhone key={branch.id} branch={branch} />}

      <ConfirmDialog
        isOpen={isAsking}
        title={hasBranches ? `Are you at ${branch.name} now?` : "Are you at your shop now?"}
        confirmLabel="Yes, I am"
        busy={busy}
        onConfirm={saveLocation}
        onClose={() => setIsAsking(false)}
      >
        We save the place where you stand now as {hasBranches ? "this branch" : "your shop"}. Customers can send a visit only from there, so nobody can
        scan from home.
      </ConfirmDialog>
    </section>
  );
}
