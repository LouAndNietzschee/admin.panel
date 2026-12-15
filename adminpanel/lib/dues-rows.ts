import type { createClient } from "@/lib/supabase/server";
import { istanbulParts } from "@/lib/dates";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Tx = (s: string, ...a: (string | number)[]) => string;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

/** Aidat satırları (kısmi tahsilatlar dahil): Aidatlar sayfası ve Dışa aktar aynı kuralı kullanır */
export async function loadDuesRows(supabase: Supabase, tx: Tx) {
  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, member_id, amount_try, due_date, status, paid_at, method, member:profiles!payments_member_id_fkey(full_name), membership:memberships(package:packages(name)), pt:pt_packages(total_lessons), entries:payment_entries(amount_try, paid_at, method)"
    )
    .order("due_date", { ascending: false });
  if (error) console.error("Ödemeler okunamadı:", error.message);

  return (data ?? []).map((p) => ({
    id: p.id,
    memberId: p.member_id,
    name: one(p.member)?.full_name ?? tx("İsimsiz üye"),
    plan: one(one(p.membership)?.package)?.name ?? (one(p.pt) ? tx("{0} derslik özel ders", one(p.pt).total_lessons) : ""),
    amount: Number(p.amount_try),
    due: p.due_date,
    paid: p.status === "paid",
    paidDate: p.paid_at ? istanbulParts(p.paid_at).date : "",
    method: p.method ?? "",
    // Tahsilatlar: kısmi ödemeler dahil, her biri kendi tarihi ve yöntemiyle
    entries: (p.entries ?? [])
      .map((e) => ({ amount: Number(e.amount_try), date: istanbulParts(e.paid_at).date, method: e.method ?? "" }))
      .sort((a, b) => (a.date < b.date ? -1 : 1)),
  })).map((r) => {
    const collected = r.entries.reduce((t, e) => t + e.amount, 0);
    return { ...r, collected, remaining: Math.max(0, Math.round((r.amount - collected) * 100) / 100) };
  });
}

export type DuesRow = Awaited<ReturnType<typeof loadDuesRows>>[number];
