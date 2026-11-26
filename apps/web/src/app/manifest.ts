import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "eco-live — Plateforme Webradio & Replays",
    short_name: "eco-live",
    description:
      "eco-live : écoutez vos webradios en direct, retrouvez vos émissions en replay et lancez votre propre chaîne.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#F11717",
    lang: "fr",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/brand/eco-live-logo.png",
        sizes: "1024x1024",
        type: "image/png",
      },
    ],
  };
}
