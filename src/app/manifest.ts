import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KEYSMASH: Typing Test",
    short_name: "KEYSMASH",
    description: "An offline-first typing test built for flow.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fff4d6",
    theme_color: "#ffd93d",
    orientation: "any",
    categories: ["productivity", "education"],
    icons: [
      { src: "/icons/icon-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
