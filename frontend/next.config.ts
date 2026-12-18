import type { NextConfig } from "next";

// Read when the server starts in dev, and at build time for production.
const backendUrl = process.env.BACKEND_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  cacheComponents: true,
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
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backendUrl}/api/:path*` }];
  },
};

export default nextConfig;
