"use client";

import { useState } from "react";
import { Choices } from "@/components/ui/choices";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { BranchChoice } from "@/lib/customer-api";

interface Props {
  isOpen: boolean;
  /** The nearest one on top. They stay set while the dialog closes. */
  branches: BranchChoice[];
  confirmLabel: string;
  busy: boolean;
  onConfirm: (branchId: string) => void;
  onClose: () => void;
}

/** Two branches are close together, or the phone's location is not exact. */
export function BranchQuestion({ isOpen, branches, confirmLabel, busy, onConfirm, onClose }: Props) {
  const [picked, setPicked] = useState("");
  const value = branches.find(({ id }) => id === picked)?.id ?? branches[0]?.id ?? "";
  return (
    <ConfirmDialog
      isOpen={isOpen}
      title="Which branch are you in?"
      confirmLabel={confirmLabel}
      busy={busy}
      onConfirm={() => onConfirm(value)}
      onClose={onClose}
    >
      <Choices
        name="customer-branch"
        options={branches.map(({ id, name, address }) => ({ id, title: name, note: address }))}
        value={value}
        onChange={setPicked}
      />
    </ConfirmDialog>
  );
}
