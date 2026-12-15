import type { createClient } from "@/lib/supabase/server";
import type { MemberRow } from "@/app/uyeler/members-view";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

/** Üye listesi satırları: Üyeler sayfası ve Dışa aktar aynı kuralı kullanır */
export async function loadMemberRows(supabase: Supabase, today: string): Promise<MemberRow[]> {
  const dayMs = 86_400_000;
  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, phone, email, created_at, user_id, memberships(start_date, end_date, package:packages(name), freezes:membership_freezes(start_date, end_date, ended_on)), payments(amount_try, due_date, status, entries:payment_entries(amount_try))"
    )
    .eq("role", "member")
    .order("full_name");

  if (error) console.error("Üyeler okunamadı:", error.message);

  return (data ?? []).map((p) => {
    // En son biten üyelik = güncel üyelik
    const ms = [...(p.memberships ?? [])].sort((a, b) => (a.end_date < b.end_date ? 1 : -1))[0];
    const overdue = (p.payments ?? []).filter((x) => x.status !== "paid" && x.due_date < today);
    // Dondurma bugün sürüyorsa (erken bitirildiyse dönüş gününe kadar)
    const frozen = (ms?.freezes ?? []).some(
      (f) => f.start_date <= today && (f.ended_on ? f.ended_on > today : f.end_date >= today)
    );
    const daysLeft = ms ? Math.round((Date.parse(ms.end_date) - Date.parse(today)) / dayMs) : null;

    let status: MemberRow["status"] = "none";
    if (daysLeft !== null) status = daysLeft < 0 ? "expired" : daysLeft <= 7 ? "ending" : "active";

    return {
      id: p.id,
      name: p.full_name,
      phone: p.phone ?? "",
      email: p.email ?? "",
      hasAccount: !!p.user_id,
      plan: one(ms?.package)?.name ?? "",
      endDate: ms?.end_date ?? "",
      daysLeft,
      status,
      // Gecikmiş tutar: kalan borç (kısmi tahsilatlar düşülür)
      overdueAmount: overdue.reduce(
        (t, x) => t + Number(x.amount_try) - (x.entries ?? []).reduce((u, e) => u + Number(e.amount_try), 0),
        0
      ),
      frozen,
    };
  });
}
