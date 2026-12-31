"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DateField } from "@/components/ui/date-picker";
import { TextField } from "@/components/ui/field";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { addExpense, deleteExpense, type CostsData, type Expense, type ExpenseKind } from "@/lib/admin-api";
import { formatPaise } from "@/lib/money";
import { formatFullDate } from "@/lib/time";
import { FormButtons, SelectField, toNumber } from "./form-parts";
import { Empty, Loading, Panel, StatGrid } from "./parts";

const KINDS: Record<ExpenseKind, string> = {
  recharge: "SMS wallet recharge",
  other: "Other cost (server, domain…)",
};
const KIND_NAMES: Record<ExpenseKind, string> = { recharge: "SMS recharge", other: "Other cost" };

interface Props {
  today: string;
  /** The report above must load again. */
  onChanged: () => void;
}

/** The SMS wallet, its recharges, and other costs that the admin types in. */
export function ProfitCosts({ today, onChanged }: Props) {
  const { data, error, retry } = useAdminData<CostsData>("/profit/costs");
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<Expense | null>(null);
  const { busy, save } = useSave();

  const reload = () => {
    retry();
    onChanged();
  };

  async function remove() {
    if (!removing) return;
    const isDone = await save(() => deleteExpense(removing.id), "Deleted.");
    setRemoving(null);
    if (isDone) reload();
  }

  if (error) return <LoadFailed message={error} onRetry={retry} />;
  if (!data) return <Loading heights={["h-48"]} />;
  const { wallet, recharged, smsCost, expenses } = data;

  return (
    <div className="space-y-4">
      <h2 className="px-1 text-base font-bold tracking-tight text-stone-900">SMS wallet and other costs</h2>
      <StatGrid
        stats={[
          {
            label: "In the wallet now",
            value: wallet?.balance != null ? formatPaise(wallet.balance) : "–",
            note: !wallet ? "SMS is not set up" : wallet.balance === null ? "OTP Flow did not answer" : "from OTP Flow",
          },
          { label: "Recharged", value: formatPaise(recharged), note: "all time" },
          { label: "Used by SMS", value: formatPaise(smsCost), note: "all time" },
          {
            label: "Other costs",
            value: formatPaise(expenses.reduce((sum, e) => sum + (e.kind === "other" ? e.amount : 0), 0)),
            note: "in the list below",
          },
        ]}
      />
      <Panel
        title="Recharges and costs"
        action={
          !isAdding && (
            <Button variant="secondary" className="min-h-10! px-3! text-[13px]!" onClick={() => setIsAdding(true)}>
              Add
            </Button>
          )
        }
      >
        <p className="px-4 pb-3 text-[13px] leading-relaxed text-stone-500 sm:px-5">
          A recharge of ₹50 or more is added here by itself, when the next SMS goes out or this page is opened. It does
          not lower the profit: the SMS do, when they are sent.
        </p>
        {isAdding && (
          <div className="border-t border-stone-100 px-4 py-4 sm:px-5">
            <ExpenseForm
              today={today}
              onCancel={() => setIsAdding(false)}
              onSaved={() => {
                setIsAdding(false);
                reload();
              }}
            />
          </div>
        )}
        {expenses.length === 0 ? (
          <Empty>Nothing here yet.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100 border-t border-stone-100">
            {expenses.map((expense) => (
              <li key={expense.id} className="flex items-center gap-3 py-2 pr-2 pl-4 text-sm sm:pr-3 sm:pl-5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words text-stone-900">
                    {KIND_NAMES[expense.kind]}
                    {expense.note && `: ${expense.note}`}
                  </p>
                  <p className="text-xs text-stone-500">
                    {formatFullDate(expense.spentOn)}
                    {expense.isAutomatic && " · found automatically"}
                  </p>
                </div>
                <span className="font-semibold tabular-nums text-stone-900">{formatPaise(expense.amount)}</span>
                <button
                  type="button"
                  aria-label={`Delete ${KIND_NAMES[expense.kind]} of ${formatPaise(expense.amount)}`}
                  onClick={() => setRemoving(expense)}
                  className="min-h-11 cursor-pointer rounded-lg px-2 text-[13px] font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-stone-900"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <ConfirmDialog
        isOpen={removing !== null}
        title="Delete this entry?"
        confirmLabel="Delete"
        confirmVariant="danger"
        busy={busy}
        onConfirm={remove}
        onClose={() => setRemoving(null)}
      >
        {removing && `${KIND_NAMES[removing.kind]} of ${formatPaise(removing.amount)} on ${formatFullDate(removing.spentOn)}. Only the entry here is deleted, no money moves.`}
      </ConfirmDialog>
    </div>
  );
}

function ExpenseForm({ today, onSaved, onCancel }: { today: string; onSaved: () => void; onCancel: () => void }) {
  const [kind, setKind] = useState<ExpenseKind>("recharge");
  const [amount, setAmount] = useState("");
  const [spentOn, setSpentOn] = useState(today);
  const [note, setNote] = useState("");
  const { busy, save } = useSave();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await save(() => addExpense({ kind, amount: toNumber(amount), spentOn, note }), "Added.")) onSaved();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="What" options={KINDS} value={kind} onChange={setKind} />
        <TextField label="Amount (₹)" inputMode="decimal" value={amount} onChange={setAmount} />
        <DateField label="Date" max={today} value={spentOn} onChange={setSpentOn} />
        <TextField label="Note" placeholder="Can be empty" maxLength={200} value={note} onChange={setNote} />
      </div>
      <FormButtons label="Add" busy={busy} onCancel={onCancel} />
    </form>
  );
}
