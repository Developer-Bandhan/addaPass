"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { Reveal } from "@/components/ui/motion";
import { errorMessage } from "@/lib/api";
import { showError, showSuccess } from "@/lib/notify";
import {
  addBranch,
  getBranches,
  MAIN_BRANCH,
  saveBranch,
  type Branch,
  type BranchList,
} from "@/lib/owner-api";
import { useOwner } from "./owner-context";

const TEXT_BUTTON =
  "min-h-11 cursor-pointer rounded-lg px-2 text-[13px] font-semibold text-stone-600 hover:text-stone-950 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-brand";

/** The shop's branches. They share one card, one free item and one customer list. */
export function BranchesSetting() {
  const { shop, setShop } = useOwner();
  const [limit, setLimit] = useState<number | null>(null);
  const [error, setError] = useState("");
  /** The branch with an open form, or "new" */
  const [openId, setOpenId] = useState<string | null>(null);
  const [toClose, setToClose] = useState<Branch | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getBranches(shop.id).then(
      (loaded) => active && setLimit(loaded.limit),
      (err) => active && setError(errorMessage(err)),
    );
    return () => {
      active = false;
    };
  }, [shop.id]);

  async function save(action: () => Promise<BranchList>, message: string) {
    setBusy(true);
    try {
      setShop({ ...shop, branches: (await action()).branches });
      setOpenId(null);
      showSuccess(message);
    } catch (err) {
      showError(err);
    }
    setBusy(false);
    setToClose(null);
  }

  if (limit === null) return error && <LoadFailed message={error} />;
  const { branches } = shop;
  const used = branches.filter((branch) => branch.isOpen).length;
  const isFull = used >= limit;

  return (
    <section className="rounded-3xl border border-stone-200/90 bg-white p-5 shadow-[0_12px_30px_-16px_rgba(28,25,23,0.12)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-stone-900">Branches</h2>
          <p className="mt-0.5 text-xs text-stone-600">
            One card for all your branches. Customers can collect visits and take the free item in any of them.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-stone-700">
          {used} of {limit}
        </span>
      </div>

      <ul className="mt-3 divide-y divide-stone-100">
        {branches.map((branch) => (
          <li key={branch.id} className="py-1.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className={`text-sm font-semibold break-words ${branch.isOpen ? "text-stone-900" : "text-stone-500"}`}>
                  {branch.name}
                  {!branch.isOpen && <span className="font-medium"> (closed)</span>}
                </p>
                {branch.address && <p className="text-xs break-words text-stone-500">{branch.address}</p>}
              </div>
              <div className="-mr-2 flex shrink-0">
                <button
                  type="button"
                  aria-label={`Edit ${branch.name}`}
                  onClick={() => setOpenId(openId === branch.id ? null : branch.id)}
                  className={TEXT_BUTTON}
                >
                  Edit
                </button>
                {branches.length > 1 && (
                  <button
                    type="button"
                    aria-label={`${branch.isOpen ? "Close" : "Open"} ${branch.name}`}
                    disabled={busy}
                    onClick={() =>
                      branch.isOpen
                        ? setToClose(branch)
                        : save(() => saveBranch(shop.id, branch.id, { isOpen: true }), `${branch.name} is open.`)
                    }
                    className={TEXT_BUTTON}
                  >
                    {branch.isOpen ? "Close" : "Open"}
                  </button>
                )}
              </div>
            </div>
            <Reveal isOpen={openId === branch.id}>
              <BranchForm
                branch={branch}
                busy={busy}
                onSave={(input) => save(() => saveBranch(shop.id, branch.id, input), "Branch saved.")}
              />
            </Reveal>
          </li>
        ))}
      </ul>

      {isFull ? (
        <p className="mt-2 text-[13px] leading-snug text-stone-600">
          Your plan allows {limit} {limit === 1 ? "branch" : "branches"}.{" "}
          {used < branches.length && "To open another one, close one first. "}
          <Link href="/owner/plan" className="font-semibold text-brand underline-offset-4 hover:underline">
            See bigger plans
          </Link>
        </p>
      ) : (
        <>
          {openId !== "new" && (
            <Button variant="secondary" onClick={() => setOpenId("new")} className="mt-2 w-full">
              Add a branch
            </Button>
          )}
          <Reveal isOpen={openId === "new"}>
            <BranchForm
              branch={null}
              busy={busy}
              onSave={(input) =>
                save(
                  () => addBranch(shop.id, input),
                  `${input.name} is added. Open the counter QR on a phone there.`,
                )
              }
            />
          </Reveal>
        </>
      )}

      <ConfirmDialog
        isOpen={toClose !== null}
        title={toClose ? `Close ${toClose.name}?` : ""}
        confirmLabel="Close"
        confirmVariant="danger"
        busy={busy}
        onConfirm={() =>
          toClose &&
          save(() => saveBranch(shop.id, toClose.id, { isOpen: false }), `${toClose.name} is closed.`)
        }
        onClose={() => setToClose(null)}
      >
        Its counter phones stop. Customers and visits stay, and you can open it again.
      </ConfirmDialog>
    </section>
  );
}

interface FormProps {
  /** null for a new one */
  branch: Branch | null;
  busy: boolean;
  onSave: (input: { name: string; address?: string }) => void;
}

function BranchForm({ branch, busy, onSave }: FormProps) {
  const [name, setName] = useState(branch?.name ?? "");
  const [address, setAddress] = useState(branch?.address ?? "");
  const [hasError, setHasError] = useState(false);
  const isMain = branch?.id === MAIN_BRANCH;

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = name.trim();
    setHasError(!text);
    if (!text) return showError("Enter the branch name.");
    onSave(isMain ? { name: text } : { name: text, address });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 pt-2 pb-3">
      <TextField
        label="Branch name"
        placeholder="Example: Salt Lake"
        maxLength={60}
        value={name}
        hasError={hasError}
        onChange={(value) => {
          setName(value);
          setHasError(false);
        }}
      />
      {!isMain && (
        <TextField
          label="Address"
          placeholder="Can be empty"
          maxLength={200}
          value={address}
          onChange={setAddress}
        />
      )}
      <Button type="submit" busy={busy} className="w-full">
        {branch ? "Save" : "Add branch"}
      </Button>
    </form>
  );
}
