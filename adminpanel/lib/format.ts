import { loc } from "@/lib/i18n";

// Ortak biçimlendirme yardımcıları

/** ₺1.500 */
export const tl = (n: number) => `₺${Number(n).toLocaleString(loc())}`;

/** YYYY-MM-DD -> "21 Kas" ya da istenen biçim */
export const fmtDate = (ymd: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  ymd ? new Intl.DateTimeFormat(loc(), { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`)) : "";

/** 05321234567 -> "0532 123 45 67" */
export const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : p;
};

/** İki tarih arası gün farkı (b - a) */
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** "18:00" + 90 dk -> "19:30" */
export const endTime = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

/** Ad soyaddan baş harfler */
export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("");

/** Supabase ilişkili kaydı bazen dizi, bazen nesne döndürür */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const one = (x: any) => (Array.isArray(x) ? x[0] : x);

export const methodLabel: Record<string, string> = { nakit: "Nakit", kart: "Kart", havale: "Havale" };

// İsimlerin her kelimesinin ilk harfini büyütür: "mehmet yılmaz" → "Mehmet Yılmaz" (geri kalanına dokunmaz)
export const properName = (s: string) =>
  s
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toLocaleUpperCase("tr-TR") + w.slice(1) : w))
    .join(" ");
