import type { MetadataRoute } from "next";
import { BUSINESS } from "@/lib/business";

/**
 * Nothing is blocked here on purpose: search engines must be able to open a private page
 * to see that it says noindex (next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${BUSINESS.website}/sitemap.xml`,
  };
}
