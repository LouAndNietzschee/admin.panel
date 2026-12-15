import type { SupabaseClient } from "@supabase/supabase-js";
import { istanbulParts } from "@/lib/dates";
import { one } from "@/lib/format";
import type { Coach, Member, PtPackage, PtSession, PtTemplate, SessionStatus } from "./types";
import { getT } from "@/lib/i18n/server";

/** Özel ders paketleri ve dersleri (isteğe bağlı tek paket) */
export async function loadPackages(supabase: SupabaseClient, onlyId?: string) {
  let q = supabase
    .from("pt_packages")
    .select(
      "id, total_lessons, price_try, created_at, member_id, coach_id, lesson_minutes, expires_on, note, member:profiles!pt_packages_member_id_fkey(full_name), coach:profiles!pt_packages_coach_id_fkey(full_name), pt_sessions(id, scheduled_at, duration_min, status, note)"
    )
    .order("created_at", { ascending: false });
  if (onlyId) q = q.eq("id", onlyId);

  let payQ = supabase.from("payments").select("pt_package_id, status").not("pt_package_id", "is", null);
  if (onlyId) payQ = payQ.eq("pt_package_id", onlyId);

  const [{ data, error }, { data: pays }] = await Promise.all([q, payQ]);
  if (error) console.error("Özel dersler okunamadı:", error.message);

  const paid = new Map<string, boolean>();
  for (const p of pays ?? []) paid.set(p.pt_package_id, p.status === "paid");

  const packages: PtPackage[] = [];
  const sessions: PtSession[] = [];

  for (const p of data ?? []) {
    const member = one(p.member)?.full_name ?? "";
    const coach = one(p.coach)?.full_name ?? "";
    const list = (p.pt_sessions ?? []) as { id: string; scheduled_at: string; duration_min: number; status: SessionStatus; note: string | null }[];

    for (const s of list) {
      const { date, time } = istanbulParts(s.scheduled_at);
      sessions.push({
        id: s.id,
        pkgId: p.id,
        date,
        time,
        minutes: s.duration_min,
        status: s.status,
        note: s.note ?? "",
        memberId: p.member_id,
        member,
        coachId: p.coach_id ?? "",
        coach,
      });
    }

    packages.push({
      id: p.id,
      memberId: p.member_id,
      member,
      coachId: p.coach_id ?? "",
      coach,
      total: p.total_lessons,
      done: list.filter((s) => s.status === "done").length,
      noShow: list.filter((s) => s.status === "no_show").length,
      planned: list.filter((s) => s.status === "planned").length,
      price: Number(p.price_try),
      paid: paid.get(p.id) ?? Number(p.price_try) === 0,
      lessonMinutes: p.lesson_minutes ?? 60,
      expiresOn: p.expires_on ?? "",
      createdOn: istanbulParts(p.created_at).date,
      note: p.note ?? "",
    });
  }

  sessions.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
  return { packages, sessions };
}

export async function loadPeople(supabase: SupabaseClient) {
  const tx = await getT();
  const [coachRes, memberRes] = await Promise.all([
    supabase.from("profiles").select("id, full_name, pt_rate").in("role", ["coach", "admin"]).order("full_name"),
    supabase.from("profiles").select("id, full_name").eq("role", "member").order("full_name"),
  ]);
  const coaches: Coach[] = (coachRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.full_name || tx("İsimsiz"),
    rate: c.pt_rate === null || c.pt_rate === undefined ? null : Number(c.pt_rate),
  }));
  const members: Member[] = (memberRes.data ?? []).map((m) => ({ id: m.id, name: m.full_name }));
  return { coaches, members };
}

export async function loadTemplates(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("pt_templates")
    .select("id, name, lessons, price_try, validity_days, lesson_minutes, active")
    .order("lessons");
  const templates: PtTemplate[] = (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    lessons: t.lessons,
    price: Number(t.price_try),
    validityDays: t.validity_days,
    lessonMinutes: t.lesson_minutes,
    active: t.active,
  }));
  return templates;
}
