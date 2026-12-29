"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApiError } from "@/lib/api";
import { deviceName } from "@/lib/device-name";
import { showError } from "@/lib/notify";
import {
  getBranches,
  getCounterDevices,
  MAIN_BRANCH,
  startCounter,
  type Branch,
  type CounterDevices,
} from "@/lib/owner-api";
import { formatDateTime } from "@/lib/time";
import { useOwner } from "./owner-context";

const BRANCH_KEY = "addapass-counter-branch";

/** The branch this phone was the counter of the last time. */
function lastBranch(branches: Branch[]): string {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(BRANCH_KEY);
  } catch {
    // Storage can be blocked: the first branch is picked.
  }
  return branches.find((branch) => branch.id === saved)?.id ?? branches[0]!.id;
}

/**
 * Turns this device into the counter screen with one tap. A shop with more branches picks one first.
 * When the plan allows no more counter phones, the owner picks the phone that stops.
 */
export function OpenCounter() {
  const router = useRouter();
  const { shop } = useOwner();
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<"branch" | "replace" | null>(null);
  // These stay set while a dialog closes, so its text does not vanish.
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState(MAIN_BRANCH);
  const [phones, setPhones] = useState<CounterDevices>({ devices: [], limit: 1 });
  const [replaceId, setReplaceId] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setStep(null); // messages appear behind an open dialog
      showError(err);
    }
    setBusy(false); // Next.js keeps this page in memory and may show it again
  }

  const open = () =>
    run(async () => {
      const list = (await getBranches(shop.id)).branches.filter((branch) => branch.isOpen);
      if (list.length === 0) {
        showError("All branches are closed. Open one in Settings first.");
        return;
      }
      if (list.length === 1) return start(list[0]!.id);
      setBranches(list);
      setBranchId(lastBranch(list));
      setStep("branch");
    });

  async function start(branch: string, replace: string | null = null) {
    try {
      await startCounter(shop.id, { name: deviceName(), branchId: branch, replaceId: replace });
    } catch (err) {
      if (!(err instanceof ApiError && err.code === "COUNTER_LIMIT")) throw err;
      const found = await getCounterDevices(shop.id);
      setPhones(found);
      setReplaceId(longestUnused(found.devices)?.id ?? "");
      setBranchId(branch);
      setStep("replace");
      return;
    }
    try {
      localStorage.setItem(BRANCH_KEY, branch);
    } catch {
      // Only for the next time.
    }
    setStep(null);
    router.replace("/counter");
  }

  const [onlyPhone, ...morePhones] = phones.devices;

  return (
    <div className="relative mt-4">
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl bg-brand px-4 py-2.5 text-white shadow-xs transition-all hover:bg-brand-dark disabled:opacity-60 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span className="flex items-center gap-2.5">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4.5 w-4.5" aria-hidden="true">
            <rect x="3" y="3" width="5" height="5" rx="1" />
            <rect x="12" y="3" width="5" height="5" rx="1" />
            <rect x="3" y="12" width="5" height="5" rx="1" />
            <path strokeLinecap="round" d="M12 12h2v2h-2zm3 3h2v2h-2zm-3 2h2m3-5v2" />
          </svg>
          <span className="text-sm font-semibold">{busy ? "Please wait…" : "Open Counter QR"}</span>
        </span>
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-white/90" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      <ConfirmDialog
        isOpen={step === "branch"}
        title="Which branch is this phone in?"
        confirmLabel="Open QR"
        busy={busy}
        onConfirm={() => run(() => start(branchId))}
        onClose={() => setStep(null)}
      >
        <Choices
          name="counter-branch"
          options={branches.map(({ id, name, address }) => ({ id, title: name, note: address }))}
          value={branchId}
          onChange={setBranchId}
        />
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={step === "replace"}
        title="Use this phone as the counter?"
        confirmLabel="Use this phone"
        busy={busy}
        onConfirm={() => run(() => start(branchId, replaceId))}
        onClose={() => setStep(null)}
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
            onChange={setReplaceId}
          />
        )}
        <Link
          href="/owner/plan"
          className="mt-2 inline-block font-semibold text-brand underline-offset-4 hover:underline"
        >
          See bigger plans
        </Link>
      </ConfirmDialog>
    </div>
  );
}

/** Picked first in the list of phones to stop. */
const longestUnused = (devices: CounterDevices["devices"]) =>
  [...devices].sort((a, b) => (a.lastSeenAt ?? "").localeCompare(b.lastSeenAt ?? ""))[0];

const lastUsed = ({ isOnline, lastSeenAt }: CounterDevices["devices"][number]) =>
  isOnline ? "working now" : lastSeenAt ? `last used ${formatDateTime(lastSeenAt)}` : "not used yet";

interface ChoicesProps {
  name: string;
  options: { id: string; title: string; note: string | null }[];
  value: string;
  onChange: (id: string) => void;
}

const Choices = ({ name, options, value, onChange }: ChoicesProps) => (
  <div className="mt-3 max-h-[45vh] space-y-2 overflow-y-auto p-0.5">
    {options.map((option) => (
      <label
        key={option.id}
        className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-brand ${
          option.id === value ? "border-stone-900 ring-1 ring-stone-900" : "border-stone-200"
        }`}
      >
        <input
          type="radio"
          name={name}
          checked={option.id === value}
          onChange={() => onChange(option.id)}
          className="h-4.5 w-4.5 shrink-0 accent-stone-900"
        />
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-stone-900">{option.title}</span>
          {option.note && <span className="block text-xs text-stone-500">{option.note}</span>}
        </span>
      </label>
    ))}
  </div>
);
