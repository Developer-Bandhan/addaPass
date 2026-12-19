import { useSyncExternalStore } from "react";
import { api } from "./api";

/** Things that wait for the admin, shown as numbers in the admin menu. */
export interface AdminBadges {
  /** Feedback not marked done yet */
  feedback: number;
  /** Shops in their extra days to pay */
  paymentsDue: number;
}

let badges: AdminBadges | null = null;
const listeners = new Set<() => void>();

/** Loads the numbers again. Quiet on failure: the menu then keeps the old ones. */
export async function loadAdminBadges(): Promise<void> {
  try {
    badges = await api<AdminBadges>("/admin/badges");
    listeners.forEach((listener) => listener());
  } catch {
    // not logged in, or offline
  }
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useAdminBadges = (): AdminBadges | null =>
  useSyncExternalStore(subscribe, () => badges, () => null);
