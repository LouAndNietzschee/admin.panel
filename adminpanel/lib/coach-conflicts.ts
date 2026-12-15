import type { SupabaseClient } from "@supabase/supabase-js";
import { istanbulParts } from "@/lib/dates";
import { fmtDate } from "@/lib/format";
import type { Tx } from "@/lib/i18n";

// Antrenör çakışma kontrolünün TEK kaynağı: grup dersi eklerken ve özel ders planlarken aynı kural.
export type Slot = { start: number; end: number; date: string; time: string };

export const slotOf = (iso: string, minutes: number): Slot => {
  const start = Date.parse(iso);
  const { date, time } = istanbulParts(iso);
  return { start, end: start + minutes * 60_000, date, time };
};

export const overlaps = (a: Slot, b: Slot) => a.start < b.end && b.start < a.end;

/** Antrenörün verilen saatlerde grup dersi ya da özel dersi var mı? Çakışmaları okunur cümle olarak döner. */
export async function coachConflicts(
  supabase: SupabaseClient,
  tx: Tx,
  coachId: string,
  slots: Slot[],
  ignoreSessionId?: string,
): Promise<string[]> {
  if (!slots.length) return [];
  const from = new Date(Math.min(...slots.map((s) => s.start)) - 86_400_000).toISOString();
  const to = new Date(Math.max(...slots.map((s) => s.end)) + 86_400_000).toISOString();

  const [classes, pt] = await Promise.all([
    supabase.from("classes").select("title, starts_at, duration_min").eq("coach_id", coachId).gte("starts_at", from).lt("starts_at", to),
    supabase
      .from("pt_sessions")
      .select("id, scheduled_at, duration_min, status, pt_packages!inner(coach_id, member:profiles!pt_packages_member_id_fkey(full_name))")
      .eq("pt_packages.coach_id", coachId)
      .neq("status", "no_show")
      .gte("scheduled_at", from)
      .lt("scheduled_at", to),
  ]);

  const out = new Set<string>();
  for (const s of slots) {
    const when = `${fmtDate(s.date)} ${s.time}`;
    for (const c of classes.data ?? []) {
      if (overlaps(s, slotOf(c.starts_at, c.duration_min))) out.add(tx("{0}: antrenörün {1} grup dersi var", when, c.title));
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const c of (pt.data ?? []) as any[]) {
      if (c.id === ignoreSessionId) continue;
      if (overlaps(s, slotOf(c.scheduled_at, c.duration_min))) {
        const pkg = Array.isArray(c.pt_packages) ? c.pt_packages[0] : c.pt_packages;
        const m = Array.isArray(pkg?.member) ? pkg.member[0] : pkg?.member;
        out.add(tx("{0}: antrenörün {1} özel dersi var", when, m?.full_name ?? tx("başka bir öğrenciyle")));
      }
    }
  }
  return [...out];
}
