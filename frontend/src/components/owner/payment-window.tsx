import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { Payment } from "@/lib/billing-api";
import { formatMonths, formatRupees } from "@/lib/money";

interface Props {
  /** The payment to make, or null when the window is closed. */
  payment: Payment | null;
  busy: boolean;
  /** `proof` goes to the server, which decides whether it was paid. */
  onClose: (proof: unknown) => void;
}

/**
 * The payment window for testing: no money moves. The window of a real gateway goes here later.
 * The server already says which one to open.
 */
export function PaymentWindow({ payment, busy, onClose }: Props) {
  return (
    <ConfirmDialog
      isOpen={payment !== null}
      title="Test payment"
      confirmLabel={payment ? `Pay ${formatRupees(payment.amount)}` : "Pay"}
      busy={busy}
      onConfirm={() => onClose("success")}
      onClose={() => onClose("cancelled")}
    >
      {payment && `${formatMonths(payment.months)} for ${formatRupees(payment.amount)}. `}
      This is only a test. No real money is taken.
    </ConfirmDialog>
  );
}
