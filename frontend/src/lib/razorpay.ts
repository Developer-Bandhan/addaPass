import type { RazorpayCheckout } from "./billing-api";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

/** What Razorpay's window gives back after a successful payment. The server checks it. */
export interface RazorpaySuccess {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { contact?: string };
  theme?: { color?: string };
  handler: (response: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void; confirm_close?: boolean };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

let loading: Promise<void> | null = null;

/** Loads Razorpay's script once, only when someone pays. */
function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null; // try again next time
      script.remove();
      reject(new Error("Could not open the payment window. Check your internet and try again."));
    };
    document.body.appendChild(script);
  });
  return loading;
}

/**
 * Opens Razorpay's window. Resolves with the proof after a payment, or null when the window was
 * closed without one (the server then asks Razorpay itself).
 */
export async function payWithRazorpay(
  checkout: RazorpayCheckout,
  details: { description: string; phone?: string },
): Promise<RazorpaySuccess | null> {
  await loadScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Could not open the payment window. Please try again.");
  return new Promise((resolve) => {
    new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: "AddaPass",
      description: details.description,
      prefill: details.phone ? { contact: `+91${details.phone}` } : undefined,
      theme: { color: "#2d2521" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null), confirm_close: true },
    }).open();
  });
}
