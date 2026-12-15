import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif, Manrope } from "next/font/google";
import "./globals.css";

// Sayfa çizilmeden önce kayıtlı temayı uygular (açık temada beyaz yanıp sönme olmasın)
const themeScript = `try{if(["login","sifremi-unuttum","sifre-yenile"].indexOf(location.pathname.split("/")[1])<0&&/(?:^|; )theme=light/.test(document.cookie))document.documentElement.classList.add("light")}catch(e){}`;


// Panelin metin ve başlık yazısı
const body = DM_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
});

const display = DM_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-display-src",
});

// Matwork logosundaki yazı
const brand = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-brand-src",
});

// Giriş ekranı başlığı
const heading = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["700", "800"],
  variable: "--font-heading-src",
});

export const metadata: Metadata = {
  title: "Matwork",
  description: "Spor salonları için yönetim paneli",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" suppressHydrationWarning className={`${body.variable} ${display.variable} ${brand.variable} ${heading.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
