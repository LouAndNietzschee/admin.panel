// Türkiye saatiyle tarih yardımcıları (Türkiye sabit UTC+3, yaz saati yok)

export const TZ = "Europe/Istanbul";

/** Bugünün tarihi, YYYY-MM-DD */
export const istanbulToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

/** YYYY-MM-DD tarihine gün ekle */
export function addDays(ymd: string, days: number) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Verilen tarihin haftasının pazartesisi */
export function mondayOf(ymd: string) {
  const day = new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 = pazar
  return addDays(ymd, day === 0 ? -6 : 1 - day);
}

/** Tarih + saat (Türkiye) -> ISO zaman damgası */
export const toIso = (ymd: string, hhmm: string) => `${ymd}T${hhmm}:00+03:00`;

/** Zaman damgasını Türkiye saatine göre tarih ve saate ayır */
export function istanbulParts(iso: string) {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const time = new Intl.DateTimeFormat("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
  return { date, time };
}

export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
