import { api } from "./api";
import type { Position } from "./location";
import { phoneKey } from "./phone-key";
import type { RewardStep } from "./rewards";
import type { SocialLinks } from "./social-links";

export interface PublicShop {
  id: string;
  name: string;
  logoUrl: string | null;
  rewardText: string;
  /** A picture of the free item */
  rewardImageUrl: string | null;
  visitsRequired: number;
  /** Smaller gifts before the free item */
  extraRewards: RewardStep[];
  /** Days to fill the card, from its first visit. Missing on the home page's example card. */
  rewardDays?: number | null;
  /** Only a bill of this many rupees gives a visit. Missing on the home page's example card. */
  minBill?: number | null;
  phone: string | null;
  mapsUrl: string | null;
  socialLinks: SocialLinks;
  /**
   * approve: a printed QR, and the shop accepts each visit. counter: the changing QR on a screen.
   * both: it depends on the branch.
   * Missing on the home page's example card.
   */
  visitMode?: "counter" | "approve" | "both";
  /** More than one branch is open. */
  hasBranches?: boolean;
}

/** The location fits more than one branch: the customer says which one it is. */
export interface BranchChoice {
  id: string;
  name: string;
  address: string | null;
}

export interface Card {
  shop: PublicShop;
  count: number;
  isRewardReady: boolean;
  /** The visits of the last smaller gift taken on this card */
  takenUpTo: number;
  /** The last day to fill the card. Null: no limit. Missing on the home page's example card. */
  lastDay?: string | null;
  /** The card before this one ran out. */
  hasExpired?: boolean;
  totalVisits: number;
  lastVisitAt: string | null;
  /** False when the customer muted this shop. Missing on the home page's example card. */
  notificationsOn?: boolean;
}

export interface VisitResult {
  /** paused: the shop is not counting visits. A free item can still be taken. */
  status: "counted" | "already_counted" | "joined" | "paused";
  card: Card;
  /** The shop's fixed time between two visits. The time left is kept secret on purpose. */
  visitGapMinutes: number;
}

/** The visitor is not a member yet. `customerName` is set when they are logged in. */
export interface JoinNeeded {
  status: "join_needed";
  shop: PublicShop;
  customerName: string | null;
}

/** "scan" also counts the visit that was just scanned. "poster" only joins. */
export type JoinSource = "scan" | "poster";

const post = (body?: unknown) => ({ method: "POST", body });

const scans = new Map<string, Promise<VisitResult | JoinNeeded>>();

/**
 * Sends a counter QR scan. The same QR is sent only once while the page is open, so going
 * back to the page shows the same result instead of "already counted".
 */
export function scanQr(shopId: string, token: string): Promise<VisitResult | JoinNeeded> {
  const key = `${shopId} ${token}`;
  let result = scans.get(key);
  if (!result) {
    result = api<VisitResult | JoinNeeded>("/visits/scan", post({ shopId, token, phoneKey: phoneKey() }));
    scans.set(key, result);
    result.then(
      // Joining changes what the next answer would be, so only final results are kept.
      (r) => r.status === "join_needed" && scans.delete(key),
      () => scans.delete(key),
    );
  }
  return result;
}

/**
 * Joins a shop after the OTP sent to `phone`. A new number gets an account with `name`; a
 * registered one is logged in and keeps its name and cards.
 */
export const joinWithOtp = (input: {
  shopId: string;
  source: JoinSource;
  name: string;
  phone: string;
  code: string;
}) => api<VisitResult>("/customers/join", post(input));

/** Joins with the account that is already logged in. */
export const joinShop = (shopId: string, source: JoinSource) =>
  api<VisitResult>("/cards", post({ shopId, source }));

/** shopId: the shop being joined, so the admin sees which shop the SMS was for. */
export const requestCustomerOtp = (phone: string, shopId?: string) =>
  api("/customers/otp", post({ phone, shopId }));

export const customerLogin = (phone: string, code: string) =>
  api("/customers/login", post({ phone, code }));

export const customerLogout = () => api("/customers/logout", post());

/** Mutes or unmutes one shop's notifications. */
export const setShopNotifications = (shopId: string, on: boolean) =>
  api<{ on: boolean }>(`/cards/${shopId}/notifications`, { method: "PUT", body: { on } });

export const getCards = () =>
  api<{
    customer: { name: string; phone: string };
    cards: Card[];
    /** Shops that have not accepted this customer's last visit yet */
    waitingShopIds: string[];
  }>("/cards");

export type VisitRequestStatus = "waiting" | "accepted" | "rejected";

/** Sends a visit to a shop with a printed QR. The location is only checked, not saved. */
export const requestVisit = (shopId: string, position: Position, branchId?: string) =>
  api<
    | (Omit<VisitResult, "status"> & { status: "waiting" | "already_counted" | "paused" })
    | { status: "choose_branch"; branches: BranchChoice[] }
  >("/visit-requests", post({ shopId, position, branchId }));

/** The last visit sent to this shop. `status` is null when there is none. */
export const getVisitRequest = (shopId: string) =>
  api<Omit<VisitResult, "status"> & { status: VisitRequestStatus | null }>(
    `/visit-requests/${shopId}`,
  );

export const getShopCard = (shopId: string) =>
  api<{ shop: PublicShop; customerName: string | null; card: Card | null }>(`/cards/${shopId}`);

export interface Redemption {
  id: string;
  shopId: string;
  shopName: string;
  rewardText: string;
  customerName: string;
  /** expired: an old ticket, from when they ended after 5 minutes. */
  status: "active" | "given" | "expired";
  givenAt: string | null;
  redeemMode: "scan" | "tap";
  visitMode: "counter" | "approve";
  createdAt: string;
  serverTime: string;
}

/**
 * Takes the free item. `token` comes from the counter QR. With a printed QR there is none; a shop with
 * more branches then needs the location, and gives `branches` back when it fits more than one.
 */
export const redeem = (
  shopId: string,
  proof: { token?: string; position?: Position; branchId?: string },
) =>
  api<{ redemption: Redemption } | { redemption: null; branches: BranchChoice[] }>(
    "/redemptions",
    post({ shopId, ...proof, phoneKey: phoneKey() }),
  );

export const getRedemption = (id: string) =>
  api<{ redemption: Redemption }>(`/redemptions/${id}`).then((r) => r.redemption);

/** The shop tapped "Item given" on this phone. Works only when the shop uses that mode. */
export const giveRedemption = (id: string) =>
  api<{ redemption: Redemption }>(`/redemptions/${id}/give`, post()).then((r) => r.redemption);

export const getActiveRedemptions = () =>
  api<{ redemptions: Redemption[] }>("/redemptions/active").then((r) => r.redemptions);

export interface Offer {
  title: string;
  body: string;
  imageUrl: string | null;
  createdAt: string;
}

/** An offer the customer got in the last 30 days, also if the phone notification was removed. */
export interface InboxOffer extends Offer {
  id: string;
  shopId: string;
  /** Not opened yet */
  isNew: boolean;
}

export const getOffers = () =>
  api<{ offers: InboxOffer[] }>("/notifications/offers").then((r) => r.offers);

/** Takes an offer out of this customer's list for good. */
export const removeOffer = (notificationId: string) =>
  api(`/notifications/offers/${notificationId}`, { method: "DELETE" });

/** Shows an offer, and tells the shop that it was opened. */
export const openOffer = (notificationId: string) =>
  api<{ offer: Offer; card: Card }>(`/notifications/${notificationId}/open`, post());
