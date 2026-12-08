import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kalata",
    short_name: "Kalata",
    description: "Save for tax little by little. Build your business credibility.",
    start_url: "/app",
    display: "standalone",
    background_color: "#f4f1e8",
    theme_color: "#f8b73a",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
