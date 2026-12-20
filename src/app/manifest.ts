import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site";

// Web-App-Manifest: macht HealthOS über „Zum Home-Bildschirm" zu einer
// eigenen App auf dem iPhone — eigenes Icon, Vollbild ohne Safari-Leisten,
// eigener App-Switcher-Eintrag. Die iOS-spezifischen Meta-Tags
// (apple-mobile-web-app-*) setzt `metadata.appleWebApp` in app/layout.tsx.
//
// Wird unter /manifest.webmanifest ausgeliefert; src/proxy.ts lässt die
// Datei ohne Login durch, weil Browser das Manifest ohne Cookies laden.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.metaDescription,
    lang: "de",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#07080d",
    theme_color: "#07080d",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
