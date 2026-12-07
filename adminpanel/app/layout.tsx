import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";

// Sayfa çizilmeden önce kayıtlı temayı uygular (açık temada beyaz yanıp sönme olmasın)
const themeScript = `try{if(/(?:^|; )theme=light/.test(document.cookie))document.documentElement.classList.add("light")}catch(e){}`;


const body = Barlow({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
});

const display = Barlow_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-display-src",
});

export const metadata: Metadata = {
  title: "Salon Paneli",
  description: "Dövüş sporları salonları için yönetim paneli",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
