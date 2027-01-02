import { api } from "./api";
import type { ShopPlan } from "./billing-api";
import type { Redemption } from "./customer-api";
import type { PosterDesign, PosterSettings } from "./poster";
import type { RewardStep } from "./rewards";
import type { SocialLinks } from "./social-links";

export interface Owner {
  id: string;
  name: string;
  phone: string;
}

export interface ShopInput {
  name: string;
  logoUrl: string | null;
  phone: string;
  mapsUrl: string | null;
  socialLinks: SocialLinks;
  rewardText: string;
  /** A picture of the free item */
  rewardImageUrl: string | null;
  visitsRequired: number;
  /** Smaller gifts before the free item */
  extraRewards: RewardStep[];
  /** Days to fill the card, from its first visit. Null: no limit. */
  rewardDays: number | null;
  visitGapMinutes: number;
}

/**
 * How the shop confirms a free item. scan: it scans the QR on the customer's ticket.
 * tap: it taps a button on the customer's phone.
 */
export type RedeemMode = "scan" | "tap";

/** counter: a QR on a screen that changes. approve: a printed QR, and the shop accepts each visit. */
export type VisitMode = "counter" | "approve";

export interface Shop extends ShopInput {
  id: string;
  /** The first branch on top. A shop without branches has only that one. */
  branches: Branch[];
  redeemMode: RedeemMode;
  /** Only a bill of this many rupees gives a visit. Null: every scan. */
  minBill: number | null;
  /** The owner's own words and photo on the wall poster. Null: the ready-made poster. */
  poster: PosterSettings | null;
  /** The designs to choose from: the admin can hide some. Never empty. */
  posterDesigns: PosterDesign[];
  /** The admin turned the shop off: the app shows only that. */
  isTurnedOff: boolean;
  /** The admin's help number, only while the shop is off. */
  helpPhone: string | null;
  plan: ShopPlan;
}

type LoginResult =
  { isNew: false; owner: Owner } | { isNew: true; signupToken: string };

const post = (body?: unknown) => ({ method: "POST", body });

export const requestOtp = (phone: string) =>
  api("/owners/otp", post({ phone }));

export const login = (phone: string, code: string) =>
  api<LoginResult>("/owners/login", post({ phone, code }));

export const signup = (signupToken: string, name: string) =>
  api<{ owner: Owner }>("/owners/signup", post({ signupToken, name }));

export const logout = () => api("/owners/logout", post());

export const getMe = () =>
  api<{ owner: Owner }>("/owners/me").then((r) => r.owner);

export const getShops = () =>
  api<{ shops: Shop[] }>("/shops").then((r) => r.shops);

export const createShop = (input: ShopInput) =>
  api<{ shop: Shop }>("/shops", post(input)).then((r) => r.shop);

export const updateShop = (
  id: string,
  input: Partial<Omit<Shop, "id" | "plan">>,
) =>
  api<{ shop: Shop }>(`/shops/${id}`, { method: "PATCH", body: input }).then(
    (r) => r.shop,
  );

export interface CounterDevice {
  id: string;
  name: string;
  branchName: string;
  /** Set up with a link for the staff of the branch. */
  isStaff: boolean;
  lastSeenAt: string | null;
  isOnline: boolean;
}

export interface CounterDevices {
  devices: CounterDevice[];
  /** How many the plan allows. */
  limit: number;
}

/**
 * Turns this device into the counter screen. Fails with COUNTER_LIMIT when the plan allows no more
 * phones; `replaceId` is the one that stops instead.
 */
export const startCounter = (
  shopId: string,
  input: { name: string; branchId: string; replaceId: string | null },
) => api(`/shops/${shopId}/counter-devices`, post(input));

export const getCounterDevices = (shopId: string) =>
  api<CounterDevices>(`/shops/${shopId}/counter-devices`);

export const revokeCounterDevice = (shopId: string, deviceId: string) =>
  api(`/shops/${shopId}/counter-devices/${deviceId}/revoke`, post());

/**
 * A link that turns another phone into the staff phone of one branch, without the owner's login.
 * It works once. Fails with COUNTER_LIMIT like startCounter.
 */
export const createStaffLink = (
  shopId: string,
  input: { branchId: string; replaceId: string | null },
) =>
  api<{ id: string; path: string; minutes: number }>(
    `/shops/${shopId}/counter-devices/staff-links`,
    post(input),
  );

/** True when a phone has opened the link. */
export const isStaffLinkUsed = (shopId: string, linkId: string) =>
  api<{ isUsed: boolean }>(`/shops/${shopId}/counter-devices/staff-links/${linkId}`).then(
    (r) => r.isUsed,
  );

/** The id of the first branch. */
export const MAIN_BRANCH = "main";

export interface Branch {
  id: string;
  name: string;
  address: string | null;
  isOpen: boolean;
  /** Each branch counts visits its own way. */
  visitMode: VisitMode;
  /** Where the branch is. Needed for "approve". */
  location: { latitude: number; longitude: number } | null;
  /** Metres from the location where a customer can send a visit. */
  visitRadius: number;
}

/** True when an open branch counts visits this way. With all branches closed, the first one says it. */
export function usesMode({ branches }: Shop, mode: VisitMode): boolean {
  const open = branches.filter((branch) => branch.isOpen);
  return (open.length > 0 ? open : branches.slice(0, 1)).some((branch) => branch.visitMode === mode);
}

/** One branch in the filters, or all of them together. */
export const ALL_BRANCHES = "all";
const branchQuery = (branchId: string, sign: "?" | "&" = "?") =>
  branchId === ALL_BRANCHES ? "" : `${sign}branch=${branchId}`;

export interface BranchList {
  branches: Branch[];
  /** How many can be open. */
  limit: number;
}

export const getBranches = (shopId: string) =>
  api<BranchList>(`/shops/${shopId}/branches`);

export const addBranch = (
  shopId: string,
  input: { name: string; address?: string },
) => api<BranchList>(`/shops/${shopId}/branches`, post(input));

export const saveBranch = (
  shopId: string,
  branchId: string,
  input: Partial<Pick<Branch, "name" | "address" | "isOpen" | "visitMode" | "location" | "visitRadius">>,
) =>
  api<BranchList>(`/shops/${shopId}/branches/${branchId}`, {
    method: "PATCH",
    body: input,
  });

export type OfferAudience = "all" | "inactive" | "one_away";

export interface OfferQuota {
  /** AddaPass turned this shop's offers off. */
  stopped: boolean;
  /** No limits on offers. */
  unlimited: boolean;
  /** Offers per 30 days and per day */
  perMonth: number;
  perDay: number;
  usedMonth: number;
  usedToday: number;
  /** Offers from AddaPass for special days, used after the limits. */
  extra: number;
  canSend: boolean;
  /** When the next offer can be sent, when none can be sent now. */
  nextAt: string | null;
}

export interface AudienceCount {
  members: number;
  /** Members with notifications on. */
  reachable: number;
}

export const getOfferQuota = (shopId: string) =>
  api<{ quota: OfferQuota }>(`/shops/${shopId}/notifications/quota`).then(
    (r) => r.quota,
  );

export const getAudience = (
  shopId: string,
  audience: OfferAudience,
  days: number,
) =>
  api<AudienceCount>(
    `/shops/${shopId}/notifications/audience?audience=${audience}&days=${days}`,
  );

export const sendOffer = (
  shopId: string,
  offer: {
    title: string;
    body: string;
    imageUrl: string | null;
    audience: OfferAudience;
    days: number;
  },
) =>
  api<{ quota: OfferQuota }>(
    `/shops/${shopId}/notifications`,
    post(offer),
  ).then((r) => r.quota);

/** Numbers since midnight in India. */
export interface TodayStats {
  visits: number;
  newCustomers: number;
  redemptions: number;
}

export const getToday = (shopId: string, branchId: string) =>
  api<{ today: TodayStats }>(`/shops/${shopId}/dashboard/today${branchQuery(branchId)}`).then(
    (r) => r.today,
  );

export interface PeriodNumbers extends TodayStats {
  /** Customers who joined before this time and visited in it. */
  cameBack: number;
}

/** The shop's numbers for one day or the last 7, 14 or 30 days. Dates are India dates. */
export interface ShopStats {
  from: string;
  to: string;
  days: number;
  current: PeriodNumbers;
  /** The same length of time just before. */
  previous: PeriodNumbers;
  /** Visits per hour of the day, 0 to 23. */
  hours: { hour: number; visits: number }[];
  /** Visits per day, for more than one day. */
  perDay: { day: string; visits: number }[];
  /** Each branch. Empty for a shop with one branch. */
  branches: {
    name: string;
    isOpen: boolean;
    visits: number;
    redemptions: number;
  }[];
}

export type StatsChoice = { date: string } | { last: 7 | 14 | 30 };

export const getStats = (shopId: string, choice: StatsChoice, branchId: string) =>
  api<{ stats: ShopStats }>(
    `/shops/${shopId}/dashboard/stats?${"last" in choice ? `last=${choice.last}` : `date=${choice.date}`}${branchQuery(branchId, "&")}`,
  ).then((r) => r.stats);

export interface ShopCustomer {
  id: string;
  name: string;
  phone: string;
  count: number;
  totalVisits: number;
  totalRedeemed: number;
  lastVisitAt: string | null;
  joinedAt: string;
  /** The visits of the last smaller gift taken on this card */
  takenUpTo: number;
}

export interface CustomerPage {
  customers: ShopCustomer[];
  total: number;
  pageSize: number;
}

export type CustomerFilter = "all" | "ready" | "one_away" | "inactive";
export type CustomerSort = "recent" | "visits" | "name";

export interface CustomerQuery {
  search: string;
  filter: CustomerFilter;
  sort: CustomerSort;
  page: number;
}

export const getCustomers = (
  shopId: string,
  { search, filter, sort, page }: CustomerQuery,
) =>
  api<CustomerPage>(
    `/shops/${shopId}/dashboard/customers?` +
      new URLSearchParams({ search, filter, sort, page: String(page) }),
  );

/** Returns the new count. */
export const adjustCount = (
  shopId: string,
  customerId: string,
  delta: 1 | -1,
  reason: string,
) =>
  api<{ count: number }>(
    `/shops/${shopId}/dashboard/customers/${customerId}/adjust`,
    post({ delta, reason }),
  ).then((r) => r.count);

/** Address of the file with all customers: csv for Excel, vcf for phone contacts. */
export const exportUrl = (shopId: string, type: "csv" | "vcf") =>
  `/api/shops/${shopId}/dashboard/customers.${type}`;

export interface OfferResults {
  sent: number;
  opened: number;
  visits: number;
}

export interface SentOffer extends OfferResults {
  id: string;
  title: string;
  body: string;
  status: "pending" | "sending" | "sent" | "failed";
  createdAt: string;
}

export interface OfferHistory {
  offers: SentOffer[];
  /** Reward reminders */
  automatic: OfferResults;
  /** "We miss you" messages */
  comeback: OfferResults;
}

export const COMEBACK_DAYS = [7, 14, 21, 30] as const;
export type ComebackDays = (typeof COMEBACK_DAYS)[number];

/** The "We miss you" message. `days: null` means off. */
export interface Comeback {
  days: ComebackDays | null;
  title: string;
  body: string;
}

/** `away`: customers who would get it now, for each choice of days. */
export const getComeback = (shopId: string) =>
  api<{ comeback: Comeback; away: Record<ComebackDays, number> }>(
    `/shops/${shopId}/notifications/comeback`,
  );

export type RewardAlertKey = "two" | "one" | "ready";

/** Alerts after a visit. `{reward}` in a text becomes the reward. "ready" is always on. */
export interface RewardAlert {
  on: boolean;
  title: string;
  body: string;
}
export type RewardAlerts = Record<RewardAlertKey, RewardAlert>;

export const getRewardAlerts = (shopId: string) =>
  api<{ alerts: RewardAlerts }>(
    `/shops/${shopId}/notifications/reward-alerts`,
  ).then((r) => r.alerts);

export const saveRewardAlerts = (shopId: string, alerts: RewardAlerts) =>
  api<{ alerts: RewardAlerts }>(
    `/shops/${shopId}/notifications/reward-alerts`,
    {
      method: "PUT",
      body: alerts,
    },
  ).then((r) => r.alerts);

export const saveComeback = (shopId: string, comeback: Comeback) =>
  api<{ comeback: Comeback }>(`/shops/${shopId}/notifications/comeback`, {
    method: "PUT",
    body: comeback,
  }).then((r) => r.comeback);

export const getOfferHistory = (shopId: string) =>
  api<OfferHistory>(`/shops/${shopId}/notifications`);

/** The ticket whose QR the owner scanned. */
export const getShopTicket = (shopId: string, ticketId: string) =>
  api<{ redemption: Redemption }>(
    `/shops/${shopId}/redemptions/${ticketId}`,
  ).then((r) => r.redemption);

export const giveShopTicket = (shopId: string, ticketId: string) =>
  api<{ redemption: Redemption }>(
    `/shops/${shopId}/redemptions/${ticketId}/give`,
    post(),
  ).then((r) => r.redemption);

export interface VisitRequest {
  id: string;
  customerName: string;
  customerPhone: string;
  /** The time of the scan */
  createdAt: string;
  branchName: string;
}

/** Visits that wait for the shop's answer. */
export const getVisitRequests = (shopId: string, branchId: string) =>
  api<{ requests: VisitRequest[] }>(`/shops/${shopId}/visit-requests${branchQuery(branchId)}`).then(
    (r) => r.requests,
  );

/** "rejected" after accept: the customer already has a visit for that time. */
export const answerVisit = (shopId: string, requestId: string, answer: "accept" | "reject") =>
  api<{ status: "accepted" | "rejected" }>(
    `/shops/${shopId}/visit-requests/${requestId}/${answer}`,
    post(),
  );

export type ShopTicket = Redemption & { customerPhone: string; branchName: string };

/** Tickets the shop still has to give an item for. */
export const getShopTickets = (shopId: string, branchId: string) =>
  api<{ redemptions: ShopTicket[] }>(`/shops/${shopId}/redemptions${branchQuery(branchId)}`).then(
    (r) => r.redemptions,
  );

export const giveFromList = (shopId: string, ticketId: string) =>
  api(`/shops/${shopId}/redemptions/${ticketId}/give-from-list`, post());

/** Makes all QRs shown until now stop working. */
export const replaceQrSecret = (shopId: string) =>
  api(`/shops/${shopId}/new-qr-secret`, post());
