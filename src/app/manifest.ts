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
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
