export const TRAFFIC_SOURCES = {
  untagged: "Untagged",
  share: "Shared link",
  whatsapp: "WhatsApp",
  facebook: "Facebook",
  instagram: "Instagram",
  telegram: "Telegram",
  email: "Email",
  qr: "QR link",
};

export type TrafficSource = keyof typeof TRAFFIC_SOURCES;

export function isTrafficSource(value: string | null): value is TrafficSource {
  return value !== null && Object.hasOwn(TRAFFIC_SOURCES, value);
}

export const PAGE_LABELS: Record<string, string> = {
  "/": "Homepage",
  "/loyalty-card-for-cafes": "Guide: cafes",
  "/loyalty-card-for-restaurants": "Guide: restaurants",
  "/loyalty-card-for-momo-stalls": "Guide: momo stalls",
  "/paper-stamp-card-vs-digital": "Guide: paper or digital",
  "/how-to-get-repeat-customers": "Guide: repeat customers",
  "/contact": "Contact",
  "/privacy": "Privacy policy",
  "/refund": "Refund policy",
  "/status": "Service status",
  "/terms": "Terms",
  "/c": "Customer cards",
  "/c/free/[id]": "Customer reward",
  "/c/offer/[id]": "Customer offer",
  "/c/redeem/[id]": "Customer redemption",
  "/s/[id]": "Shop poster link",
  "/v/[id]": "Counter QR scan",
  "/counter": "Counter screen",
  "/owner": "Owner dashboard",
  "/owner/app-settings": "Owner app settings",
  "/owner/customers": "Owner customer list",
  "/owner/free/[id]": "Owner reward ticket",
  "/owner/login": "Owner login",
  "/owner/offers": "Owner offers",
  "/owner/plan": "Owner plan",
  "/owner/poster": "Owner wall poster",
  "/owner/reports": "Owner reports",
  "/owner/settings": "Shop settings",
};

export function analyticsPage(pathname: string): string | null {
  // Only these routes take an ID. Replace it before building the request body.
  const route = pathname.replace(/\/$/, "") || "/";
  const template = route.replace(/^(\/(?:s|v|c\/(?:free|offer|redeem)|owner\/free))\/[^/]+$/, "$1/[id]");
  return Object.hasOwn(PAGE_LABELS, template) ? template : null;
}
