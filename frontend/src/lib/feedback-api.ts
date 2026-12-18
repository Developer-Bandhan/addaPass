import { api } from "./api";

export type FeedbackKind = "bug" | "idea" | "other";
export type FeedbackFrom = "owner" | "customer";

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string }[] = [
  { value: "bug", label: "Problem" },
  { value: "idea", label: "Idea" },
  { value: "other", label: "Other" },
];

/** Whether the admin has the feedback button on. */
export const getFeedbackStatus = () => api<{ isOn: boolean }>("/feedback").then((r) => r.isOn);

export const sendFeedback = (from: FeedbackFrom, body: { kind: FeedbackKind; message: string; page: string }) =>
  api(`/feedback/${from}`, { method: "POST", body });

// --- admin ---

export interface AdminFeedback {
  id: string;
  kind: FeedbackKind;
  message: string;
  fromRole: FeedbackFrom;
  name: string | null;
  phone: string | null;
  shops: string[];
  page: string | null;
  device: string | null;
  isDone: boolean;
  createdAt: string;
}

export interface AdminFeedbackList {
  items: AdminFeedback[];
  counts: { new: number; done: number };
  isOn: boolean;
}

export const markFeedbackDone = (id: string, done: boolean) =>
  api(`/admin/feedback/${id}`, { method: "PATCH", body: { done } });

export const saveFeedbackOn = (isOn: boolean) =>
  api("/admin/feedback/settings", { method: "PUT", body: { isOn } });
