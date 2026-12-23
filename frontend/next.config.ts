import type { NextConfig } from "next";

// Read when the server starts in dev, and at build time for production.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:4000";

// Sent with every page. No full Content-Security-Policy yet: Razorpay's checkout script and Next.js's own
// inline scripts would need testing first. frame-ancestors alone stops other sites from showing our pages
// inside theirs (to trick a tap on Redeem or Log out). No Permissions-Policy: the QR scanner needs the camera.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

// Pages that are only for shops, customers and the admin: Google must not list them.
const privatePages = ["/admin", "/c", "/counter", "/owner", "/s", "/status", "/v"];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Do not tell visitors which framework runs the site.
  poweredByHeader: false,
  // Development only: lets a phone on the same Wi-Fi or hotspot open the site by this PC's IP address.
  allowedDevOrigins: ["192.168.*.*", "172.20.10.*", "10.*.*.*", "*.trycloudflare.com"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The browser only talks to this server, so login cookies stay first-party.
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...privatePages.map((page) => ({
        source: `${page}/:path*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
