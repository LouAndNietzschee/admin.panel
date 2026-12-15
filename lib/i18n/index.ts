// Dil desteği: Türkçe metin anahtar, İngilizce karşılığı en.ts'de.
// Çeviri yoksa Türkçe metin aynen gösterilir.
import { en } from "./en";

export type Lang = "tr" | "en";
export const LANGS: Lang[] = ["tr", "en"];
export const LANG_COOKIE = "lang";

export type Tx = ((key: string, ...args: (string | number | null | undefined)[]) => string) & {
  lang: Lang;
  locale: string;
};

export const isLang = (v: unknown): v is Lang => v === "tr" || v === "en";
export const localeOf = (lang: Lang) => (lang === "en" ? "en-GB" : "tr-TR");

export function makeT(lang: Lang): Tx {
  const dict: Record<string, string> = lang === "en" ? en : {};
  const tx = ((key: string, ...args: (string | number | null | undefined)[]) => {
    const s = dict[key] ?? key;
    return args.length ? s.replace(/\{(\d+)\}/g, (_, i) => String(args[Number(i)] ?? "")) : s;
  }) as Tx;
  tx.lang = lang;
  tx.locale = localeOf(lang);
  return tx;
}

// Tarih ve sayı biçimlendirmesi için geçerli dil.
// Tarayıcıda LangProvider, sunucuda getT() ayarlar.
let current: Lang = "tr";
export const setCurrentLang = (lang: Lang) => {
  current = lang;
};
export const loc = () => localeOf(current);
