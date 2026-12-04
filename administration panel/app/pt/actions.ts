"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addDays, isYmd, istanbulParts, istanbulToday, toIso } from "@/lib/dates";
import { fmtDate } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

export type ActionState = { ok?: boolean; error?: string; conflicts?: string[] } | undefined;

function refresh() {
  revalidatePath("/");
  revalidatePath("/pt", "layout");
  revalidatePath("/aidatlar");
  revalidatePath("/uyeler", "layout");
}

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/\./g, "").replace(",", "."));

/* =========================================================
   Paket satma ve düzenleme
   ========================================================= */

export async function sellPtPackage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const memberId = String(formData.get("member_id") ?? "");
  const coachId = String(formData.get("coach_id") ?? "") || null;
  const lessons = num(formData.get("lessons"));
  const price = num(formData.get("price"));
  const validity = num(formData.get("validity_days"));
  const lessonMinutes = num(formData.get("lesson_minutes"));
  const note = String(formData.get("note") ?? "").trim() || null;
  const paidNow = formData.get("paid_now") === "on";
  const method = String(formData.get("method") ?? "nakit");

  if (!memberId) return { error: tx("Öğrenciyi seç.") };
  if (!Number.isInteger(lessons) || lessons < 1 || lessons > 100) return { error: tx("Ders sayısı 1 ile 100 arasında olmalı.") };
  if (!Number.isFinite(price) || price < 0) return { error: tx("Geçerli bir fiyat gir.") };
  if (!Number.isInteger(validity) || validity < 1 || validity > 730) return { error: tx("Kullanım süresi 1 ile 730 gün arasında olmalı.") };
  if (!Number.isInteger(lessonMinutes) || lessonMinutes < 15 || lessonMinutes > 240) return { error: tx("Ders süresi 15 ile 240 dakika arasında olmalı.") };

  const today = istanbulToday();
  const supabase = await createClient();
  const { data: pkg, error } = await supabase
    .from("pt_packages")
    .insert({
      member_id: memberId,
      coach_id: coachId,
      total_lessons: lessons,
      price_try: price,
      paid: paidNow,
      lesson_minutes: lessonMinutes,
      expires_on: addDays(today, validity),
      note,
    })
    .select("id")
    .single();
  if (error) return { error: tx("Özel ders paketi kaydedilemedi: {0}", error.message) };

  if (price > 0) {
    const { error: payErr } = await supabase.from("payments").insert({
      member_id: memberId,
      pt_package_id: pkg.id,
      amount_try: price,
      due_date: today,
      status: paidNow ? "paid" : "pending",
      paid_at: paidNow ? new Date().toISOString() : null,
      method: paidNow ? method : null,
    });
    if (payErr) return { error: tx("Paket açıldı ama ödeme kaydedilemedi: {0}", payErr.message) };
  }

  refresh();
  return { ok: true };
}

export async function updatePtPackage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id"));
  const total = num(formData.get("total_lessons"));
  const coachId = String(formData.get("coach_id") ?? "") || null;
  const expiresOn = String(formData.get("expires_on") ?? "");
  const lessonMinutes = num(formData.get("lesson_minutes"));
  const note = String(formData.get("note") ?? "").trim() || null;

  if (!Number.isInteger(total) || total < 1 || total > 100) return { error: tx("Ders sayısı 1 ile 100 arasında olmalı.") };
  if (expiresOn && !isYmd(expiresOn)) return { error: tx("Geçerli bir son kullanma tarihi seç.") };
  if (!Number.isInteger(lessonMinutes) || lessonMinutes < 15 || lessonMinutes > 240) return { error: tx("Ders süresi 15 ile 240 dakika arasında olmalı.") };

  const supabase = await createClient();
  const { count } = await supabase
    .from("pt_sessions")
    .select("id", { count: "exact", head: true })
    .eq("pt_package_id", id);
  if ((count ?? 0) > total)
    return { error: tx("Bu pakette {0} ders planlanmış ya da yapılmış. Ders sayısı bundan az olamaz.", count) };

  const { error } = await supabase
    .from("pt_packages")
    .update({ total_lessons: total, coach_id: coachId, expires_on: expiresOn || null, lesson_minutes: lessonMinutes, note })
    .eq("id", id);
  if (error) return { error: tx("Kaydedilemedi: {0}", error.message) };
  refresh();
  return { ok: true };
}

export async function deletePtPackage(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("pt_packages").delete().eq("id", id);
  if (error) return { error: tx("Silinemedi: {0}", error.message) };
  refresh();
  return { ok: true };
}

/* =========================================================
   Çakışma kontrolü
   ========================================================= */

type Slot = { start: number; end: number; date: string; time: string };

const slotOf = (iso: string, minutes: number): Slot => {
  const start = Date.parse(iso);
  const { date, time } = istanbulParts(iso);
  return { start, end: start + minutes * 60_000, date, time };
};

const overlaps = (a: Slot, b: Slot) => a.start < b.end && b.start < a.end;

/**
 * Verilen saatlerde antrenörün grup dersi / başka özel dersi
 * ya da öğrencinin başka özel dersi var mı?
 */
async function findConflicts(
  coachId: string | null,
  memberId: string,
  slots: Slot[],
  ignoreSessionId?: string
): Promise<string[]> {
  const tx = await getT();
  if (!slots.length) return [];
  const supabase = await createClient();
  const from = new Date(Math.min(...slots.map((s) => s.start)) - 86_400_000).toISOString();
  const to = new Date(Math.max(...slots.map((s) => s.end)) + 86_400_000).toISOString();

  const [classes, coachPt, memberPt] = await Promise.all([
    coachId
      ? supabase.from("classes").select("title, starts_at, duration_min").eq("coach_id", coachId).gte("starts_at", from).lt("starts_at", to)
      : Promise.resolve({ data: [] as { title: string; starts_at: string; duration_min: number }[] }),
    coachId
      ? supabase
          .from("pt_sessions")
          .select("id, scheduled_at, duration_min, status, pt_packages!inner(coach_id, member:profiles!pt_packages_member_id_fkey(full_name))")
          .eq("pt_packages.coach_id", coachId)
          .neq("status", "no_show")
          .gte("scheduled_at", from)
          .lt("scheduled_at", to)
      : Promise.resolve({ data: [] }),
    supabase
      .from("pt_sessions")
      .select("id, scheduled_at, duration_min, status, pt_packages!inner(member_id)")
      .eq("pt_packages.member_id", memberId)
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
    for (const c of (coachPt.data ?? []) as any[]) {
      if (c.id === ignoreSessionId) continue;
      if (overlaps(s, slotOf(c.scheduled_at, c.duration_min))) {
        const pkg = Array.isArray(c.pt_packages) ? c.pt_packages[0] : c.pt_packages;
        const m = Array.isArray(pkg?.member) ? pkg.member[0] : pkg?.member;
        out.add(tx("{0}: antrenörün {1} özel dersi var", when, m?.full_name ?? tx("başka bir öğrenciyle")));
      }
    }
    for (const c of memberPt.data ?? []) {
      if (c.id === ignoreSessionId) continue;
      if (overlaps(s, slotOf(c.scheduled_at, c.duration_min))) out.add(tx("{0}: öğrencinin bu saatte başka özel dersi var", when));
    }
  }
  return [...out];
}

/* =========================================================
   Ders planlama (tek ya da tekrarlı)
   ========================================================= */

export async function scheduleSessions(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const pkgId = String(formData.get("pt_package_id") ?? "");
  const startDate = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const minutes = num(formData.get("duration"));
  const weekdays = formData.getAll("weekdays").map(Number); // 0 = pazar ... 6 = cumartesi
  const count = weekdays.length ? num(formData.get("count")) : 1;
  const force = formData.get("force") === "1";

  if (!pkgId) return { error: tx("Paketi seç.") };
  if (!isYmd(startDate) || !/^\d{2}:\d{2}$/.test(time)) return { error: tx("Tarih ve saat seç.") };
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 240) return { error: tx("Süre 15 ile 240 dakika arasında olmalı.") };
  if (!Number.isInteger(count) || count < 1) return { error: tx("Kaç ders planlanacağını yaz.") };

  const supabase = await createClient();
  const [{ data: pkg }, { count: existing }] = await Promise.all([
    supabase.from("pt_packages").select("total_lessons, coach_id, member_id, expires_on").eq("id", pkgId).single(),
    supabase.from("pt_sessions").select("id", { count: "exact", head: true }).eq("pt_package_id", pkgId),
  ]);
  if (!pkg) return { error: tx("Paket bulunamadı.") };

  const free = pkg.total_lessons - (existing ?? 0);
  if (free <= 0) return { error: tx("Bu paketin bütün dersleri planlandı. Devam etmek için yeni özel ders paketi sat.") };
  if (count > free) return { error: tx("Bu pakette sadece {0} ders daha planlanabilir.", free) };

  // Tarihleri üret
  const dates: string[] = [];
  if (!weekdays.length) dates.push(startDate);
  else {
    for (let i = 0; i < 400 && dates.length < count; i++) {
      const d = addDays(startDate, i);
      if (weekdays.includes(new Date(`${d}T00:00:00Z`).getUTCDay())) dates.push(d);
    }
  }

  const slots = dates.map((d) => slotOf(toIso(d, time), minutes));

  if (!force) {
    const conflicts = await findConflicts(pkg.coach_id, pkg.member_id, slots);
    if (pkg.expires_on && dates.some((d) => d > pkg.expires_on))
      conflicts.unshift(tx("Bazı dersler paketin son kullanma tarihinden ({0}) sonraya düşüyor", fmtDate(pkg.expires_on)));
    if (conflicts.length) return { conflicts };
  }

  const { error } = await supabase.from("pt_sessions").insert(
    dates.map((d) => ({ pt_package_id: pkgId, scheduled_at: toIso(d, time), duration_min: minutes, status: "planned" }))
  );
  if (error) return { error: tx("Dersler kaydedilemedi: {0}", error.message) };
  refresh();
  return { ok: true };
}

/* =========================================================
   Ders işlemleri
   ========================================================= */

export async function setSessionStatus(id: string, status: "planned" | "done" | "no_show"): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("pt_sessions").update({ status, done: status === "done" }).eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

export async function saveSessionNote(id: string, note: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("pt_sessions").update({ note: note.trim() || null }).eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

export async function rescheduleSession(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id"));
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const minutes = num(formData.get("duration"));
  const force = formData.get("force") === "1";
  if (!isYmd(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: tx("Tarih ve saat seç.") };
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 240) return { error: tx("Süre 15 ile 240 dakika arasında olmalı.") };

  const supabase = await createClient();
  const { data: s } = await supabase
    .from("pt_sessions")
    .select("pkg:pt_packages(coach_id, member_id)")
    .eq("id", id)
    .single();
  const pkg = Array.isArray(s?.pkg) ? s?.pkg[0] : s?.pkg;
  if (!pkg) return { error: tx("Ders bulunamadı.") };

  if (!force) {
    const conflicts = await findConflicts(pkg.coach_id, pkg.member_id, [slotOf(toIso(date, time), minutes)], id);
    if (conflicts.length) return { conflicts };
  }

  const { error } = await supabase
    .from("pt_sessions")
    .update({ scheduled_at: toIso(date, time), duration_min: minutes })
    .eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

/** İptal: ders silinir, öğrencinin hakkı geri döner */
export async function cancelSession(id: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("pt_sessions").delete().eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

/* =========================================================
   Fiyat listesi
   ========================================================= */

export async function saveTemplate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id") ?? "");
  const row = {
    name: String(formData.get("name") ?? "").trim(),
    lessons: num(formData.get("lessons")),
    price_try: num(formData.get("price")),
    validity_days: num(formData.get("validity_days")),
    lesson_minutes: num(formData.get("lesson_minutes")),
  };
  if (row.name.length < 2) return { error: tx("Bir ad yaz, örneğin 10 ders.") };
  if (!Number.isInteger(row.lessons) || row.lessons < 1 || row.lessons > 100) return { error: tx("Ders sayısı 1 ile 100 arasında olmalı.") };
  if (!Number.isFinite(row.price_try) || row.price_try < 0) return { error: tx("Geçerli bir fiyat gir.") };
  if (!Number.isInteger(row.validity_days) || row.validity_days < 1 || row.validity_days > 730) return { error: tx("Kullanım süresi 1 ile 730 gün arasında olmalı.") };
  if (!Number.isInteger(row.lesson_minutes) || row.lesson_minutes < 15 || row.lesson_minutes > 240) return { error: tx("Ders süresi 15 ile 240 dakika arasında olmalı.") };

  const supabase = await createClient();
  const { data, error } = id
    ? await supabase.from("pt_templates").update(row).eq("id", id).select("id")
    : await supabase.from("pt_templates").insert(row).select("id");
  if (error) return { error: tx("Kaydedilemedi: {0}", error.message) };
  if (!data?.length) return { error: tx("Fiyat listesini sadece yönetici değiştirebilir.") };
  refresh();
  return { ok: true };
}

export async function setTemplateActive(id: string, active: boolean): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("pt_templates").update({ active }).eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}

export async function deleteTemplate(id: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.from("pt_templates").delete().eq("id", id);
  if (error) return { error: error.message };
  refresh();
  return { ok: true };
}
