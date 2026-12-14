import type { Tx } from "@/lib/i18n";

// Tahsilat hatalarının kullanıcıya gösterilen metni (iki ekranda aynı)
export function collectError(
  res: { error?: string; code?: "notFound" | "paid" | "amount" | "tooMuch" },
  tx: Tx,
): string {
  if (res.code === "notFound") return tx("Aidat bulunamadı.");
  if (res.code === "paid") return tx("Bu aidat zaten tamamen ödenmiş.");
  if (res.code === "amount") return tx("Geçerli bir tutar girin.");
  if (res.code === "tooMuch") return tx("Tutar kalan borçtan fazla olamaz.");
  if (res.error) return tx("Ödeme kaydedilemedi: {0}", res.error);
  return "";
}
