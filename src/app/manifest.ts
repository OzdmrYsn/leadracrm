import type { MetadataRoute } from "next";
import { tr } from "@/i18n/tr";

// Telefona ve masaüstüne kurulabilen web uygulaması. Açılınca /open oturuma göre çalışma alanına ya da girişe yönlendirir.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: tr.app.name,
    short_name: tr.app.name,
    description: tr.app.tagline,
    lang: "tr",
    start_url: "/open",
    scope: "/",
    display: "standalone",
    background_color: "#F4FAF7",
    theme_color: "#FFFFFF",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/app-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/app-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/app-icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
