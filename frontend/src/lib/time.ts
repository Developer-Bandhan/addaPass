const dateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

/** Example: "15 Dec, 1:30 pm", always in Indian time. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
});

/** Example: "15 Dec", always in Indian time. */
export const formatDate = (iso: string) => date.format(new Date(iso));

const fullDate = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Example: "15 Dec 2026", always in Indian time. */
export const formatFullDate = (iso: string) => fullDate.format(new Date(iso));

/** Example: "30 minutes", "1 hour 30m", "4 hours". */
export function formatVisitGap(minutes: number): string {
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  const hourPart = `${hours} ${hours === 1 ? "hour" : "hours"}`;
  return rem === 0 ? hourPart : `${hourPart} ${rem}m`;
}

const indiaDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", dateStyle: "short" });

/** Today in India, like "2026-12-31". */
export const indiaToday = () => indiaDay.format(new Date());
