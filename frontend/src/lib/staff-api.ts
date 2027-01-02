import { api } from "./api";

/** What a staff phone may do in its own branch. It has its own cookie, never the owner's login. */

interface Entry {
  id: string;
  customerName: string;
  /** Only the last 4 digits */
  customerPhone: string;
  createdAt: string;
}

export interface StaffRequestsData {
  branchName: string;
  visits: Entry[];
  tickets: (Entry & { rewardText: string })[];
}

const post = (body?: unknown) => ({ method: "POST", body });

export const getStaffRequests = () => api<StaffRequestsData>("/staff-phone/requests");

export const answerStaffVisit = (requestId: string, answer: "accept" | "reject") =>
  api<{ status: "accepted" | "rejected" }>(`/staff-phone/visit-requests/${requestId}/${answer}`, post());

export const giveStaffItem = (ticketId: string) =>
  api(`/staff-phone/redemptions/${ticketId}/give`, post());

/** The shop and branch a link is for. Does not use the link up. */
export const readStaffLink = (token: string) =>
  api<{ shopName: string; branchName: string }>("/counter/staff-link", post({ token }));

/** Turns this phone into the staff phone of the branch. Works once. */
export const acceptStaffLink = (token: string, name: string) =>
  api("/counter/staff-link/accept", post({ token, name }));
