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
      { src: "/icons/keysmash-k-v2-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/keysmash-k-v2-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
