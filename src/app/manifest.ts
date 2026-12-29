import type { MetadataRoute } from "next";

/** Lets a phone add bside to the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "bside: your nostalgic B-side",
    short_name: "bside",
    start_url: "/edit",
    display: "standalone",
    background_color: "#f6f1e3",
    theme_color: "#f6f1e3",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
