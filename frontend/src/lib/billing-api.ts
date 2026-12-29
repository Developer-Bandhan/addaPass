import { api } from "./api";

/**
 * trial: free days. active: paid. due: ended, but everything still works for a few days.
 * stopped: visits are not counted and offers cannot be sent.
 */
export type PlanStatus = "trial" | "active" | "due" | "stopped";

export interface ShopPlan {
  status: PlanStatus;
  endsAt: string;
  stopsAt: string;
  /** Until the plan ends, or until things stop when it is due. */
  daysLeft: number;
}

export interface Price {
  planId: string;
  months: number;
  /** Open branches, and counter phones in all of them together. */
  branches: number;
  counters: number;
  price: number;
  discount: number;
  /** What the owner pays */
  amount: number;
  discountTitle: string | null;
}

export interface PlanPrice extends Price {
  oldPrice: number | null;
  label: string | null;
  /** The plan the admin marked "Most popular". */
  isPopular: boolean;
}

export type PaymentMethod = "online" | "cash" | "upi" | "bank";

export interface Payment {
  id: string;
  months: number;
  branches: number;
  counters: number;
  amount: number;
  method: PaymentMethod;
  status: "pending" | "paid" | "failed" | "cancelled";
  paidAt: string | null;
  endsAfter: string | null;
}

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  online: "Online",
  cash: "Cash",
  upi: "UPI",
  bank: "Bank transfer",
};

/** For the website. Needs no login. */
export const getPrices = () => api<{ trialDays: number; plans: PlanPrice[] }>("/prices");

export interface PlanDetails {
  plan: ShopPlan;
  /** What the shop can use now, with the extra counter phones from the admin. */
  limits: { branches: number; counters: number };
  /** Open branches and counter phones in use. */
  used: { branches: number; counters: number };
  extraCounters: number;
  /** endsAfter: when the shop's plan would end after buying it now. */
  plans: (PlanPrice & { endsAfter: string })[];
  payments: Payment[];
  canPayOnline: boolean;
  supportPhone: string | null;
}

export const getPlanDetails = (shopId: string) => api<PlanDetails>(`/shops/${shopId}/plan`);

/** The price with a discount code. Fails when the code does not work. */
export const getQuote = (shopId: string, planId: string, code: string) =>
  api<{ price: Price }>(`/shops/${shopId}/plan/quote`, {
    method: "POST",
    body: { planId, code },
  }).then((r) => r.price);

/** What the page needs to open Razorpay's window. Only public values. */
export interface RazorpayCheckout {
  keyId: string;
  orderId: string;
  /** In paise */
  amount: number;
  currency: string;
}

/** Which payment window to open, and what it needs. */
export type PaymentWindowKind = "test" | "razorpay";

export interface StartedPayment {
  payment: Payment;
  /** null when there was nothing to pay */
  window: PaymentWindowKind | null;
  checkout: RazorpayCheckout | null;
  plan: ShopPlan;
}

export const startPayment = (shopId: string, planId: string, code: string | null) =>
  api<StartedPayment>(
    `/shops/${shopId}/plan/payments`,
    { method: "POST", body: { planId, code } },
  );

/** Tells the server that the payment window closed. `proof` is what the window gave back. */
export const completePayment = (shopId: string, paymentId: string, proof: unknown) =>
  api<{ payment: Payment; plan: ShopPlan }>(
    `/shops/${shopId}/plan/payments/${paymentId}/complete`,
    { method: "POST", body: { proof } },
  );
