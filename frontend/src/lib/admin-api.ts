import { api } from "./api";
import type { PaymentMethod, PlanStatus } from "./billing-api";
import type { PosterDesign } from "./poster";
import type { RewardStep } from "./rewards";

type LoginResult =
  | { status: "ok" }
  /** setup: the key for the authenticator app, only until the app was used once. */
  | { status: "code_needed"; setup: { secret: string; url: string } | null };

export const adminLogin = (password: string, code: string | null) =>
  api<LoginResult>("/admin/login", {
    method: "POST",
    body: { password, code },
  });

export const adminLogout = () => api("/admin/logout", { method: "POST" });

export const getAdminMe = () =>
  api<{ ok: true; otherDevices: number }>("/admin/me");

export const adminLogoutOthers = () =>
  api<{ count: number }>("/admin/logout-others", { method: "POST" });

/** Turns a shop off: the owner app, counter, scans, cards and alerts stop. Nothing is deleted. */
export const turnShopOff = (shopId: string, reason: string) =>
  api(`/admin/shops/${shopId}/turn-off`, { method: "POST", body: { reason } });

export const turnShopOn = (shopId: string) =>
  api(`/admin/shops/${shopId}/turn-on`, { method: "POST" });

/** Deletes a shop with its cards, visits and offers, for good. */
export const deleteShop = (shopId: string) =>
  api(`/admin/shops/${shopId}`, { method: "DELETE" });

/** Ends the shop owner's login on every phone, for a lost phone. */
export const logoutShopOwner = (shopId: string) =>
  api<{ count: number }>(`/admin/shops/${shopId}/logout-owner`, {
    method: "POST",
  });

interface Count {
  total: number;
  today: number;
}

export interface DayVisits {
  /** Example: "2026-12-18" */
  day: string;
  visits: number;
}

export interface OverviewData {
  overview: { shops: Count; customers: Count; visits: Count; given: Count };
  days: DayVisits[];
}

export interface AdminShop {
  id: string;
  name: string;
  logoUrl: string | null;
  ownerName: string;
  ownerPhone: string;
  createdAt: string;
  members: number;
  visits: number;
  given: number;
  lastVisitAt: string | null;
  planStatus: PlanStatus;
  planEndsAt: string;
  /** When the admin turned the shop off; null: on */
  turnedOffAt: string | null;
}

export interface AdminShopDetails extends AdminShop {
  phone: string | null;
  mapsUrl: string | null;
  rewardText: string;
  visitsRequired: number;
  extraRewards: RewardStep[];
  /** Days to fill the card. Null: no limit. */
  rewardDays: number | null;
  visitGapMinutes: number;
  redeemMode: "scan" | "tap";
  /** both: it depends on the branch. */
  visitMode: "counter" | "approve" | "both";
  ownerSince: string;
  ready: number;
  waiting: number;
  offers: number;
  counterPhones: number;
  /** Open branches, and what the plan allows */
  branches: number;
  maxBranches: number;
  maxCounters: number;
  /** Counter phones on top of the plan */
  extraCounters: number;
  countChanges: number;
  /** Phones where the owner is logged in */
  ownerLogins: number;
  turnedOffReason: string | null;
}

export interface ShopPage {
  shops: AdminShop[];
  total: number;
  pageSize: number;
}

export interface AdminCustomer {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
  shops: number;
  visits: number;
  given: number;
  lastVisitAt: string | null;
}

export interface AdminCustomerPage {
  customers: AdminCustomer[];
  total: number;
  pageSize: number;
}

export interface AdminCard {
  shopId: string;
  shopName: string;
  logoUrl: string | null;
  rewardText: string;
  count: number;
  visitsRequired: number;
  totalVisits: number;
  totalRedeemed: number;
  lastVisitAt: string | null;
  joinedAt: string;
}

export type ActivityType =
  | "visit"
  | "join"
  | "free_item"
  | "offer"
  | "count_change"
  | "shop"
  | "payment"
  | "admin";

export interface Activity {
  type: ActivityType;
  id: string;
  at: string;
  /** null for changes by the admin that are not about one shop */
  shopId: string | null;
  shopName: string | null;
  customerId: string | null;
  customerName: string | null;
  text: string | null;
  amount: number | null;
  isWaiting: boolean;
}

export interface ActivityPage {
  items: Activity[];
  hasMore: boolean;
}

export interface CustomerDetailsData {
  customer: AdminCustomer & { hasNotifications: boolean };
  cards: AdminCard[];
}

export interface ShopDetailsData {
  shop: AdminShopDetails;
  days: DayVisits[];
}

export const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  trial: "Free trial",
  active: "Paid",
  due: "Payment due",
  stopped: "Stopped",
};

export interface BillingSettings {
  trialDays: number;
  trialBranches: number;
  trialCounters: number;
  graceDays: number;
  supportPhone: string | null;
}

export interface PlanInput {
  months: number;
  branches: number;
  counters: number;
  price: number;
  oldPrice: number | null;
  label: string | null;
  isActive: boolean;
  /** Shown as "Most popular" on the website. Marking one takes the mark from others with as many branches. */
  isPopular: boolean;
}

export interface DiscountInput {
  title: string;
  /** null: everyone gets it without typing anything */
  code: string | null;
  kind: "percent" | "rupees";
  value: number;
  /** The last day, like "2026-12-31" */
  endsOn: string | null;
  maxUses: number | null;
  isFirstOnly: boolean;
  isActive: boolean;
  /** The plans it works for. null: every plan. */
  planIds: string[] | null;
}

export type AdminPlan = PlanInput & { id: string };
export type AdminDiscount = DiscountInput & { id: string; uses: number };

export interface BillingSetup {
  settings: BillingSettings;
  plans: AdminPlan[];
  discounts: AdminDiscount[];
  /** The payment gateway, or null when owners cannot pay online. "test" takes no real money. */
  onlinePayment: string | null;
  /** Razorpay with test keys: no real money moves. */
  isTestKeys: boolean;
}

export interface BillingSummary {
  thisMonth: number;
  total: number;
  statuses: Record<PlanStatus, number>;
}

export interface AdminPayment {
  id: string;
  shopId: string;
  shopName: string;
  logoUrl: string | null;
  ownerName: string;
  months: number;
  branches: number;
  counters: number;
  discount: number;
  discountTitle: string | null;
  amount: number;
  method: PaymentMethod;
  status: "pending" | "paid" | "failed" | "cancelled";
  note: string | null;
  endsAfter: string | null;
  at: string;
}

export interface AdminPaymentPage {
  payments: AdminPayment[];
  total: number;
  pageSize: number;
}

/** Changes something in prices, offers, rules or payments. */
export const saveBilling = <T = unknown>(
  method: "POST" | "PUT" | "DELETE",
  path: string,
  body?: object,
) => api<T>(`/admin/billing${path}`, { method, body });

/** Offers per 30 days and per day. */
export interface OfferLimits {
  perMonth: number;
  perDay: number;
  /** No limits at all. */
  unlimited: boolean;
}

/** A shop's offers: what it can send now, its own settings, and the limits for all shops. */
export interface ShopOffers {
  quota: OfferLimits & {
    stopped: boolean;
    usedMonth: number;
    usedToday: number;
    extra: number;
    canSend: boolean;
    nextAt: string | null;
  };
  /** perMonth and perDay: null means the limits for all shops. */
  own: {
    perMonth: number | null;
    perDay: number | null;
    extra: number;
    stopped: boolean;
    unlimited: boolean;
  };
  defaults: OfferLimits;
}

export const saveOfferLimits = (path: string, body: object) =>
  api(`/admin/offers${path}`, { method: "PUT", body });

/** The address of a list, without the empty parts of the query. */
export const withQuery = (
  path: string,
  query: Record<string, string | number | undefined>,
) =>
  `${path}?${new URLSearchParams(
    Object.entries(query).flatMap(([key, value]) =>
      value === undefined || value === "" ? [] : [[key, String(value)]],
    ),
  )}`;

/** The login code: the fixed test code (no SMS) or real SMS codes. The code itself is never sent. */
export interface OtpMode {
  useTestCode: boolean;
  /** False: no SMS company is set up on the server, so only the test code works. */
  canSendSms: boolean;
  /** False: the server does not allow the test code (ALLOW_STATIC_OTP). */
  canUseTestCode: boolean;
  /** Rupees left in the SMS wallet, or null when unknown. */
  smsBalance: number | null;
  smsPerDay: number;
}

export const saveOtpMode = (useTestCode: boolean) =>
  api<OtpMode>("/admin/otp", { method: "PUT", body: { useTestCode } });

/** Rules the admin sets on the Settings page. */
export interface AppSettings {
  otpWrongTries: number;
  smsPerPhoneDay: number;
  smsPerDay: number;
  ownerLoginDays: number;
  customerLoginDays: number;
  ownerLockMinutes: number;
  offerInboxDays: number;
}

export type SettingRanges = Record<keyof AppSettings, [number, number]>;

export const saveAppSettings = (settings: AppSettings) =>
  api<{ settings: AppSettings; ranges: SettingRanges }>("/admin/settings", {
    method: "PUT",
    body: settings,
  });

/** Login codes sent today and in 30 days, per shop. */
export interface SmsNumbers {
  today: number;
  month: number;
  limitPerDay: number;
  rows: {
    shopId: string | null;
    shopName: string | null;
    /** For codes of no shop: owner = new owners signing up, customer = logins on My cards. */
    without: "owner" | "customer" | null;
    todayOwner: number;
    todayCustomer: number;
    monthOwner: number;
    monthCustomer: number;
  }[];
}

/** Room on the server. `disk` is null when the system cannot tell. */
export interface ServerInfo {
  disk: { totalBytes: number; freeBytes: number } | null;
  uploads: { bytes: number; files: number };
  databaseBytes: number;
}

// --- profit ---

export type ProfitPeriod = "day" | "month" | "year" | "all";

/** Rupees, with paise. profit is received minus all costs; below 0 is a loss. */
export interface ProfitNumbers {
  received: number;
  payments: number;
  sms: number;
  smsCost: number;
  gatewayFee: number;
  other: number;
  profit: number;
}

export interface ProfitReportData {
  total: ProfitNumbers;
  /** Newest first. start: the day, or the first day of the month. Empty for one day. */
  rows: (ProfitNumbers & { start: string })[];
  shops: (ProfitNumbers & {
    shopId: string | null;
    shopName: string | null;
    logoUrl: string | null;
    /** SMS of no shop: new owners signing up, or customers logging in on My cards. */
    without: "owner" | "customer" | null;
  })[];
}

export type ExpenseKind = "recharge" | "other";

export interface Expense {
  id: string;
  kind: ExpenseKind;
  amount: number;
  spentOn: string;
  note: string | null;
  /** The server saw the SMS wallet go up. */
  isAutomatic: boolean;
}

export interface CostsData {
  /** null: no SMS company on the server. balance null: it did not answer. */
  wallet: { balance: number | null } | null;
  recharged: number;
  smsCost: number;
  expenses: Expense[];
}

export const addExpense = (expense: {
  kind: ExpenseKind;
  amount: number | null;
  spentOn: string;
  note: string;
}) => api("/admin/profit/expenses", { method: "POST", body: expense });

export const deleteExpense = (id: string) =>
  api(`/admin/profit/expenses/${id}`, { method: "DELETE" });

/** A wall poster design: do owners see it, and how many shops chose it. */
export interface PosterChoice {
  design: PosterDesign;
  isVisible: boolean;
  shops: number;
}

export const setPosterVisible = (design: PosterDesign, isVisible: boolean) =>
  api(`/admin/settings/posters/${design}`, { method: "PUT", body: { isVisible } });
