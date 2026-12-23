import type { MetadataRoute } from "next";
import { BUSINESS } from "@/lib/business";

/** The pages Google should show. A new public page must be added here. */
const PUBLIC_PAGES = ["/", "/contact", "/terms", "/privacy", "/refund"];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((path) => ({ url: `${BUSINESS.website}${path}` }));
}
