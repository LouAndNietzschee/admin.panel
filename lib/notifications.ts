"use server";
import { latestEnding } from "@/lib/renewals";

import { createClient } from "@/lib/supabase/server";
import { addDays, istanbulToday } from "@/lib/dates";

export type Notifications = {
  /** Vadesi geçmiş, ödenmemiş aidatlar */
  overdue: { id: string; memberId: string; name: string; amount: number; days: number }[];
  /** 7 gün içinde biten üyelikler */
  renewals: { id: string; memberId: string; name: string; plan: string; date: string }[];
  /** Son dersi kalan ya da süresi 7 gün içinde dolan özel ders paketleri */
  pt: { id: string; name: string; left: number; expiresOn: string }[];
};

const LIMIT = 5;
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? undefined;
const msPerDay = 86_400_000;

// Zil menüsü açılınca çağrılır (her sayfada değil)
export async function getNotifications(): Promise<Notifications> {
  const supabase = await createClient();
  const today = istanbulToday();
  const weekEnd = addDays(today, 7);

  const [overdueRes, renewRes, lowRes, expRes] = await Promise.all([
    supabase
      .from("payments")
      .select("id, member_id, amount_try, due_date, member:profiles!payments_member_id_fkey(full_name), entries:payment_entries(amount_try)")
      .neq("status", "paid")
      .lt("due_date", today)
      .order("due_date")
      .limit(LIMIT),
    supabase
      .from("memberships")
      .select("id, member_id, end_date, member:profiles!memberships_member_id_fkey(full_name), package:packages(name)")
      .gte("end_date", today)
      .order("end_date"),
    supabase.from("pt_remaining").select("pt_package_id").eq("remaining", 1).limit(50),
    supabase.from("pt_packages").select("id").gte("expires_on", today).lte("expires_on", weekEnd).limit(50),
  ]);
  for (const { error } of [overdueRes, renewRes, lowRes, expRes]) {
    if (error) console.error("Bildirimler:", error.message);
  }

  // Özel ders: iki listeyi birleştir, kalan dersi ve sahibini getir
  const ids = [
    ...new Set([
      ...(lowRes.data ?? []).map((r) => r.pt_package_id as string),
      ...(expRes.data ?? []).map((r) => r.id as string),
    ]),
  ];
  let pt: Notifications["pt"] = [];
  if (ids.length) {
    const [pkgRes, remRes] = await Promise.all([
      supabase
        .from("pt_packages")
        .select("id, expires_on, member:profiles!pt_packages_member_id_fkey(full_name)")
        .in("id", ids),
      supabase.from("pt_remaining").select("pt_package_id, remaining").in("pt_package_id", ids),
    ]);
    const left = new Map((remRes.data ?? []).map((r) => [r.pt_package_id as string, Number(r.remaining)]));
    pt = (pkgRes.data ?? [])
      .map((p) => ({
        id: p.id as string,
        name: one(p.member as { full_name: string } | { full_name: string }[] | null)?.full_name ?? "",
        left: left.get(p.id as string) ?? 0,
        expiresOn: (p.expires_on as string | null) ?? "",
      }))
      // Bitmiş ya da süresi geçmiş paketler uyarı olmasın
      .filter((p) => p.left > 0 && (!p.expiresOn || p.expiresOn >= today))
      .sort((a, b) => a.left - b.left || (a.expiresOn || "9").localeCompare(b.expiresOn || "9"))
      .slice(0, LIMIT);
  }

  return {
    overdue: (overdueRes.data ?? []).map((p) => ({
      id: p.id,
      memberId: p.member_id,
      name: one(p.member as { full_name: string } | { full_name: string }[] | null)?.full_name ?? "",
      // Kalan borç (kısmi tahsilatlar düşülür)
      amount: Number(p.amount_try) - (p.entries ?? []).reduce((t: number, e: { amount_try: number }) => t + Number(e.amount_try), 0),
      days: Math.round((Date.parse(today) - Date.parse(p.due_date)) / msPerDay),
    })),
    renewals: latestEnding(renewRes.data ?? [], weekEnd).slice(0, LIMIT).map((m) => ({
      id: m.id,
      memberId: m.member_id,
      name: one(m.member as { full_name: string } | { full_name: string }[] | null)?.full_name ?? "",
      plan: one(m.package as { name: string } | { name: string }[] | null)?.name ?? "",
      date: m.end_date,
    })),
    pt,
  };
}
