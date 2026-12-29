"use client";

import Link from "next/link";
import { useState } from "react";
import { ShopLogo } from "@/components/shop-logo";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadFailed } from "@/components/ui/load-failed";
import { SelectPill } from "@/components/ui/select-pill";
import { useAdminData } from "@/hooks/use-admin-data";
import { useSave } from "@/hooks/use-save";
import { saveBilling, withQuery, type AdminPayment, type AdminPaymentPage } from "@/lib/admin-api";
import { METHOD_LABELS } from "@/lib/billing-api";
import { formatMonths, formatPlan, formatRupees } from "@/lib/money";
import { formatDate, formatFullDate } from "@/lib/time";
import { Empty, Pager, Panel } from "./parts";
import { TextButton } from "./setup-list";

const FILTER_LABELS = {
  paid: "Paid",
  unfinished: "Not finished",
  cancelled: "Undone",
  all: "All payments",
};

const STATUS_LABELS = { paid: "", pending: "Not finished", failed: "Not paid", cancelled: "Undone" };

interface Props {
  /** Only this shop, and without its name in every row */
  shopId?: string;
  search?: string;
  onChanged?: () => void;
}

export function PaymentList({ shopId, search = "", onChanged }: Props) {
  const [filter, setFilter] = useState<keyof typeof FILTER_LABELS>("paid");
  const [page, setPage] = useState(1);
  const [toUndo, setToUndo] = useState<AdminPayment | null>(null);
  const { busy, save } = useSave();
  const { data, error, isLoading, retry } = useAdminData<AdminPaymentPage>(
    withQuery("/billing/payments", { shopId, search, filter, page }),
  );

  async function undo() {
    if (!toUndo) return;
    const isDone = await save(
      () => saveBilling<{ isDateRestored: boolean }>("POST", `/payments/${toUndo.id}/cancel`),
      ({ isDateRestored }) =>
        isDateRestored
          ? "Payment undone. The plan ends on the old date again."
          : "Payment undone. The date was changed after it, so please set the last day yourself.",
    );
    setToUndo(null);
    if (!isDone) return;
    retry();
    onChanged?.();
  }

  return (
    <Panel
      title="Payments"
      action={
        <SelectPill
          icon="filter"
          label="Show"
          options={FILTER_LABELS}
          value={filter}
          isChanged={filter !== "paid"}
          onChange={(next) => {
            setFilter(next);
            setPage(1);
          }}
        />
      }
    >
      {error && <LoadFailed message={error} onRetry={retry} />}
      {!data && !error && <Empty>Loading…</Empty>}
      {data && !error && data.payments.length === 0 && <Empty>No payments here.</Empty>}
      {data && !error && data.payments.length > 0 && (
        <ul className={`mt-1 divide-y divide-stone-100 transition-opacity ${isLoading ? "opacity-50" : ""}`}>
          {data.payments.map((payment) => (
            <PaymentRow
              key={payment.id}
              payment={payment}
              hasShop={!shopId}
              onUndo={() => setToUndo(payment)}
            />
          ))}
        </ul>
      )}
      {data && !error && <Pager page={page} list={data} onPage={setPage} />}
      <ConfirmDialog
        isOpen={toUndo !== null}
        title={toUndo ? `Undo the payment of ${formatRupees(toUndo.amount)}?` : ""}
        confirmLabel="Undo"
        confirmVariant="danger"
        busy={busy}
        onConfirm={undo}
        onClose={() => setToUndo(null)}
      >
        {toUndo?.shopName} loses the {toUndo && formatMonths(toUndo.months)} from this payment. You have to send
        the money back yourself.
      </ConfirmDialog>
    </Panel>
  );
}

interface RowProps {
  payment: AdminPayment;
  hasShop: boolean;
  onUndo: () => void;
}

function PaymentRow({ payment, hasShop, onUndo }: RowProps) {
  const { status, amount, method, note, discount, discountTitle, endsAfter, at } = payment;
  const facts = [
    hasShop && formatPlan(payment),
    METHOD_LABELS[method],
    status === "paid" && endsAfter && `until ${formatFullDate(endsAfter)}`,
    discount > 0 && `${formatRupees(discount)} off${discountTitle ? `, ${discountTitle}` : ""}`,
    note,
  ].filter(Boolean);
  return (
    <li className="flex gap-3 px-4 py-3 sm:items-center sm:px-5">
      {hasShop && <ShopLogo name={payment.shopName} url={payment.logoUrl} className="h-10 w-10" />}
      <div className="min-w-0 flex-1 tabular-nums">
        <div className="flex justify-between gap-3 text-sm font-semibold text-stone-900">
          {hasShop ? (
            <Link
              href={`/admin/shops/${payment.shopId}`}
              className="truncate underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-stone-900"
            >
              {payment.shopName}
            </Link>
          ) : (
            <p>{formatPlan(payment)}</p>
          )}
          <p className={status === "paid" ? "" : "text-stone-500"}>{formatRupees(amount)}</p>
        </div>
        <div className="flex justify-between gap-3 text-[13px] text-stone-500">
          <p className="min-w-0 break-words">{facts.join(" · ")}</p>
          <p className="shrink-0">{STATUS_LABELS[status] || formatDate(at)}</p>
        </div>
      </div>
      {status === "paid" && (
        <div className="-mt-3 -mr-2 shrink-0 sm:mt-0">
          <TextButton onClick={onUndo}>Undo</TextButton>
        </div>
      )}
    </li>
  );
}
