// Ders planı: hocanın kendi belirlediği bölümler ve süreleri

export type Block = { kind: string; minutes: number; note: string };

export const MAX_BLOCKS = 15;

// Bölümler sırayla bu renkleri alır (çubuk okunaklı olsun diye yan yana gelenler farklı)
const PALETTE = ["bg-blaze", "bg-chalk/80", "bg-ash", "bg-blaze/50", "bg-ash/40"];
export const blockColor = (i: number) => PALETTE[i % PALETTE.length];

export const totalMinutes = (plan: Block[]) => plan.reduce((t, b) => t + b.minutes, 0);

// Veritabanından ya da formdan gelen planı güvenli hale getirir
export function cleanPlan(raw: unknown): Block[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_BLOCKS).flatMap((b) => {
    if (!b || typeof b !== "object") return [];
    const { kind, minutes, note } = b as Record<string, unknown>;
    const k = String(kind ?? "").trim().slice(0, 40);
    const m = Math.round(Number(minutes));
    if (!k || !(m >= 1 && m <= 240)) return [];
    return [{ kind: k, minutes: m, note: String(note ?? "").trim().slice(0, 300) }];
  });
}
