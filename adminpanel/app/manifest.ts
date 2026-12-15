import type { MetadataRoute } from "next";

// Uygulama manifesti: telefona eklenince ve Google Play paketi (TWA) için kullanılır
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Matwork",
    short_name: "Matwork",
    description: "Spor salonları için yönetim paneli: ders programı, yoklama, üye ve aidat takibi.",
    lang: "tr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0c0e",
    theme_color: "#0b0c0e",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
