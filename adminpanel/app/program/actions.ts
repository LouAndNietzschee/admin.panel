"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addDays, isYmd, toIso } from "@/lib/dates";
import { cleanPlan } from "@/lib/lesson-plan";
import { getT } from "@/lib/i18n/server";
import { coachConflicts, slotOf } from "@/lib/coach-conflicts";

export type ActionState = { ok?: boolean; error?: string } | undefined;

// Ders ekle (isteğe bağlı olarak birkaç hafta tekrar)
export async function addClass(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const title = String(formData.get("title") ?? "").trim();
  const coachId = String(formData.get("coach_id") ?? "") || null;
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const duration = Number(formData.get("duration") ?? 90);
  const weeks = Math.min(52, Math.max(1, Number(formData.get("weeks") ?? 1)));

  if (title.length < 2) return { error: tx("Ders adını yaz.") };
  if (!isYmd(date)) return { error: tx("Tarih seç.") };
  if (!/^\d{2}:\d{2}$/.test(time)) return { error: tx("Saat seç.") };
  if (!(duration >= 15 && duration <= 300)) return { error: tx("Süre 15 ile 300 dakika arasında olmalı.") };

  const rows = Array.from({ length: weeks }, (_, i) => ({
    title,
    coach_id: coachId,
    starts_at: toIso(addDays(date, i * 7), time),
    duration_min: duration,
  }));

  const supabase = await createClient();

  // Aynı antrenörün aynı saatte başka dersi (grup ya da özel) varsa kaydedilmez
  if (coachId) {
    const conflicts = await coachConflicts(supabase, tx, coachId, rows.map((r) => slotOf(r.starts_at, duration)));
    if (conflicts.length) {
      const more = conflicts.length > 3 ? ` ${tx("ve {0} çakışma daha", conflicts.length - 3)}` : "";
      return { error: `${tx("Ders kaydedilmedi, antrenör bu saatlerde dolu.")} ${conflicts.slice(0, 3).join("; ")}.${more}` };
    }
  }

  const { error } = await supabase.from("classes").insert(rows);
  if (error) return { error: tx("Ders eklenemedi: {0}", error.message) };

  revalidatePath("/");
  revalidatePath("/program");
  revalidatePath("/yoklama");
  return { ok: true };
}

// Dersi sil (yoklaması da silinir)
export async function deleteClass(classId: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("classes").delete().eq("id", classId);
  if (error) return { error: tx("Ders silinemedi: {0}", error.message) };
  revalidatePath("/");
  revalidatePath("/program");
  revalidatePath("/yoklama");
  return { ok: true };
}

// Bu dersi ve sonraki haftalarda aynı gün, saat ve adla tekrarlanan dersleri sil
export async function deleteClassSeries(classId: string): Promise<ActionState & { deleted?: number }> {
  const tx = await getT();
  const supabase = await createClient();
  const { data: c, error: e1 } = await supabase.from("classes").select("title, starts_at").eq("id", classId).single();
  if (e1 || !c) return { error: tx("Bu ders bulunamadı.") };

  const { data: later, error: e2 } = await supabase
    .from("classes")
    .select("id, starts_at")
    .eq("title", c.title)
    .gte("starts_at", c.starts_at);
  if (e2) return { error: tx("Ders silinemedi: {0}", e2.message) };

  // Aynı haftanın günü ve saat (Türkiye saati, yaz saati yok: 7 günün katı)
  const base = new Date(c.starts_at).getTime();
  const week = 7 * 24 * 60 * 60 * 1000;
  const ids = (later ?? []).filter((x) => (new Date(x.starts_at).getTime() - base) % week === 0).map((x) => x.id);

  const { error } = await supabase.from("classes").delete().in("id", ids);
  if (error) return { error: tx("Ders silinemedi: {0}", error.message) };
  revalidatePath("/");
  revalidatePath("/program");
  revalidatePath("/yoklama");
  return { ok: true, deleted: ids.length };
}

// ---------- Ders planı ----------

const revalidatePlans = () => {
  revalidatePath("/");
  revalidatePath("/program");
  revalidatePath("/yoklama", "layout");
};

// Dersin konusunu ve bloklarını kaydet
export async function saveClassPlan(classId: string, topic: string, plan: unknown): Promise<ActionState> {
  const tx = await getT();
  const blocks = cleanPlan(plan);
  const t = topic.trim().slice(0, 80);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("classes")
    .update({ topic: t || null, plan: blocks })
    .eq("id", classId)
    .select("id");
  if (error) return { error: tx("Plan kaydedilemedi: {0}", error.message) };
  if (!data?.length) return { error: tx("Bu ders bulunamadı.") };
  revalidatePlans();
  return { ok: true };
}

// Geçen haftanın planlarını bu haftaya taşı.
// Eşleşme: aynı gün, aynı saat, aynı ders adı. Zaten planı olan derslere dokunmaz.
export async function copyPreviousWeek(weekStart: string): Promise<ActionState & { copied?: number }> {
  const tx = await getT();
  if (!isYmd(weekStart)) return { error: tx("Hafta geçersiz.") };
  const prevStart = addDays(weekStart, -7);
  const supabase = await createClient();
  const [prevRes, curRes] = await Promise.all([
    supabase
      .from("classes")
      .select("title, starts_at, topic, plan")
      .gte("starts_at", toIso(prevStart, "00:00"))
      .lt("starts_at", toIso(weekStart, "00:00")),
    supabase
      .from("classes")
      .select("id, title, starts_at, topic, plan")
      .gte("starts_at", toIso(weekStart, "00:00"))
      .lt("starts_at", toIso(addDays(weekStart, 7), "00:00")),
  ]);
  if (prevRes.error || curRes.error) return { error: tx("Dersler okunamadı.") };

  // Bir hafta sonrası = 7 gün sonrası, aynı saat
  const key = (title: string, iso: string, shiftDays = 0) =>
    `${title.trim().toLowerCase()}|${new Date(new Date(iso).getTime() + shiftDays * 86400000).toISOString()}`;
  const source = new Map(
    (prevRes.data ?? [])
      .filter((c) => c.topic || cleanPlan(c.plan).length)
      .map((c) => [key(c.title, c.starts_at, 7), c]),
  );

  let copied = 0;
  for (const c of curRes.data ?? []) {
    if (c.topic || cleanPlan(c.plan).length) continue;
    const src = source.get(key(c.title, c.starts_at));
    if (!src) continue;
    const { error } = await supabase.from("classes").update({ topic: src.topic, plan: cleanPlan(src.plan) }).eq("id", c.id);
    if (!error) copied++;
  }
  revalidatePlans();
  return { ok: true, copied };
}

// Şablonlar
export async function saveLessonTemplate(name: string, topic: string, plan: unknown): Promise<ActionState> {
  const tx = await getT();
  const n = name.trim().slice(0, 60);
  if (!n) return { error: tx("Şablona bir ad ver.") };
  const blocks = cleanPlan(plan);
  if (!blocks.length) return { error: tx("Boş plan şablon olarak kaydedilemez.") };
  const supabase = await createClient();
  const { error } = await supabase.from("lesson_templates").insert({ name: n, topic: topic.trim().slice(0, 80) || null, plan: blocks });
  if (error) return { error: tx("Şablon kaydedilemedi: {0}", error.message) };
  revalidatePath("/program");
  return { ok: true };
}

export async function deleteLessonTemplate(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("lesson_templates").delete().eq("id", id);
  if (error) return { error: tx("Şablon silinemedi: {0}", error.message) };
  revalidatePath("/program");
  return { ok: true };
}
