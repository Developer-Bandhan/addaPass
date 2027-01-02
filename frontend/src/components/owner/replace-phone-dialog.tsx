"use client";

import Link from "next/link";
import { useState } from "react";
import { Choices } from "@/components/ui/choices";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { CounterDevices } from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";

interface Props {
  isOpen: boolean;
  title: string;
  confirmLabel: string;
  /** They stay set while the dialog closes, so its text does not vanish. */
  phones: CounterDevices;
  busy: boolean;
  /** Gets the phone that stops. */
  onConfirm: (replaceId: string) => void;
  onClose: () => void;
}

/** The plan allows no more counter phones: the owner picks the one that stops. */
export function ReplacePhoneDialog({ isOpen, title, confirmLabel, phones, busy, onConfirm, onClose }: Props) {
  const [picked, setPicked] = useState("");
  const replaceId = phones.devices.find(({ id }) => id === picked)?.id ?? longestUnused(phones.devices)?.id ?? "";
  const [onlyPhone, ...morePhones] = phones.devices;

  return (
    <ConfirmDialog
      isOpen={isOpen}
      title={title}
      confirmLabel={confirmLabel}
      busy={busy}
      onConfirm={() => onConfirm(replaceId)}
      onClose={onClose}
    >
      <p>
        Your plan allows {phones.limit} counter {phones.limit === 1 ? "phone" : "phones"}.{" "}
        {morePhones.length === 0
          ? onlyPhone && `"${onlyPhone.name}" (${lastUsed(onlyPhone)}) will stop.`
          : "Which one should stop?"}
      </p>
      {morePhones.length > 0 && (
        <Choices
          name="counter-phone"
          options={phones.devices.map((device) => ({
            id: device.id,
            title: device.name,
            note: `${device.branchName}, ${lastUsed(device)}`,
          }))}
          value={replaceId}
          onChange={setPicked}
        />
      )}
      <Link
        href="/owner/plan"
        className="mt-2 inline-block font-semibold text-brand underline-offset-4 hover:underline"
      >
        See bigger plans
      </Link>
    </ConfirmDialog>
  );
}

/** Picked first in the list of phones to stop. */
const longestUnused = (devices: CounterDevices["devices"]) =>
  [...devices].sort((a, b) => (a.lastSeenAt ?? "").localeCompare(b.lastSeenAt ?? ""))[0];

const lastUsed = ({ isOnline, lastSeenAt }: CounterDevices["devices"][number]) =>
  isOnline ? "working now" : lastSeenAt ? `last used ${formatDateTime(lastSeenAt)}` : "not used yet";
