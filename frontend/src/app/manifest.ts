import type { MetadataRoute } from "next";

/** Makes the site installable. iPhones need this for notifications. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/c",
    name: "AddaPass",
    short_name: "AddaPass",
    description: "Your loyalty cards and free items",
    start_url: "/c",
    display: "standalone",
    background_color: "#faf8f5",
    theme_color: "#c2410c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
