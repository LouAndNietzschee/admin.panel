import { Suspense } from "react";
import { connection } from "next/server";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import DashboardView, { type DashboardData } from "./dashboard-view";
import { signOut } from "./login/actions";
import { getT } from "@/lib/i18n/server";
import { loc } from "@/lib/i18n";
import { latestEnding } from "@/lib/renewals";

// Haftalık katılım: yalnızca yoklaması alınmış (en az 1 kişi) dersler ortalamaya girer
function weekAttendance(rows: { title: string; starts_at: string; attendance: { count: number }[] }[], weekStartIso: string) {
  const ws = Date.parse(weekStartIso);
  const held = rows
    .map((r) => ({ title: r.title, cur: Date.parse(r.starts_at) >= ws, n: r.attendance?.[0]?.count ?? 0 }))
    .filter((r) => r.n > 0);
  // Ortalama tam sayı gösterilir (kişi sayısı)
  const avgOf = (xs: { n: number }[]) => (xs.length ? Math.round(xs.reduce((t, x) => t + x.n, 0) / xs.length) : null);
  const cur = held.filter((r) => r.cur);
  const byTitle = new Map<string, number[]>();
  for (const r of cur) byTitle.set(r.title, [...(byTitle.get(r.title) ?? []), r.n]);
  const top = [...byTitle]
    .map(([title, ns]) => ({ title, avg: Math.round(ns.reduce((t, n) => t + n, 0) / ns.length) }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 3);
  return { avg: avgOf(cur), prevAvg: avgOf(held.filter((r) => !r.cur)), total: cur.reduce((t, r) => t + r.n, 0), top };
}

// Türkiye saatine göre bugünün tarihi (YYYY-MM-DD)
function istanbulDate(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(d);
}

const hhmm = (iso: string) =>
  new Intl.DateTimeFormat(loc(), {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const shortDate = (ymd: string) =>
  new Intl.DateTimeFormat(loc(), { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`)
  );

// Supabase ilişkili kaydı bazen dizi, bazen nesne döndürür; tek nesneye çevir
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

export default function Home() {
  // Veriler gelene kadar iskelet ekran gösterilir
  return (
    <Suspense fallback={<PanelSkeleton active="/" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const tx = await getT();
  // Bu sayfa her istekte yeniden hesaplanır (tarih/saat ve oturum bilgisi kullanıyor)
  await connection();

  const { supabase, profile, isStaff, me } = await getMe();

  // Personel değilse şimdilik basit bir ekran
  if (!isStaff) {
    return (
      <main className="grid min-h-screen place-items-center bg-ink px-6 text-center text-chalk">
        <div className="max-w-md">
          <p className="font-display text-4xl font-bold">{tx("Merhaba")}{profile?.full_name ? `, ${profile.full_name}` : ""}</p>
          <p className="mt-3 text-ash">
            {profile
              ? tx("Üye paneli hazırlanıyor. Yakında aidatlarını ve derslerini buradan görebileceksin.")
              : tx("Hesabın henüz bir salona bağlı değil. Salonunun yöneticisinden seni bu e-posta adresiyle eklemesini iste, sonra tekrar giriş yap.")}
          </p>
          <form action={signOut} className="mt-8">
            <button className="h-10 rounded-lg border border-line px-4 text-sm font-semibold hover:bg-coal">{tx("Çıkış yap")}</button>
          </form>
        </div>
      </main>
    );
  }

  const today = istanbulDate();
  const tomorrow = istanbulDate(1);
  const weekEnd = istanbulDate(7);
  const dayStart = `${today}T00:00:00+03:00`;
  const dayEnd = `${tomorrow}T00:00:00+03:00`;
  // Haftanın ilk günü (Pazartesi) ve bir önceki hafta, İstanbul tarihine göre
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Pazartesi = 0
  const weekStart = istanbulDate(-dow);
  const prevWeekStart = istanbulDate(-dow - 7);

  const [statsRes, classesRes, overdueRes, ptRes, weekRes, renewRes] = await Promise.all([
    supabase.from("dashboard_stats").select("*").single(),

    supabase
      .from("classes")
      .select("id, title, starts_at, duration_min, topic, coach:profiles!classes_coach_id_fkey(full_name), attendance(count)")
      .gte("starts_at", dayStart)
      .lt("starts_at", dayEnd)
      .order("starts_at"),

    supabase
      .from("payments")
      .select("id, member_id, amount_try, due_date, member:profiles!payments_member_id_fkey(full_name), membership:memberships(package:packages(name)), pt:pt_packages(total_lessons), entries:payment_entries(amount_try)")
      .neq("status", "paid")
      .lt("due_date", today)
      .order("due_date")
      .limit(6),

    supabase
      .from("pt_sessions")
      .select("id, scheduled_at, duration_min, status, pt_package:pt_packages(id, total_lessons, member:profiles!pt_packages_member_id_fkey(full_name), coach:profiles!pt_packages_coach_id_fkey(full_name))")
      .gte("scheduled_at", dayStart)
      .lt("scheduled_at", dayEnd)
      .order("scheduled_at"),

    supabase
      .from("classes")
      .select("title, starts_at, attendance(count)")
      .gte("starts_at", `${prevWeekStart}T00:00:00+03:00`)
      .lt("starts_at", new Date().toISOString()),

    supabase
      .from("memberships")
      // Bugünden sonra biten tüm üyelikler: her üyenin EN SON üyeliğine bakılır (Üyeler sayfasıyla aynı kural)
      .select("id, member_id, end_date, member:profiles!memberships_member_id_fkey(full_name), package:packages(name)")
      .gte("end_date", today)
      .order("end_date"),
  ]);

  // PT kalan ders sayıları
  const ptRows = ptRes.data ?? [];
  const ptIds = ptRows.map((r) => one(r.pt_package)?.id).filter(Boolean);
  const remaining = new Map<string, number>();
  if (ptIds.length) {
    const { data } = await supabase.from("pt_remaining").select("pt_package_id, remaining").in("pt_package_id", ptIds);
    data?.forEach((r) => remaining.set(r.pt_package_id, r.remaining));
  }

  const renewing = latestEnding(renewRes.data ?? [], weekEnd);

  const s = statsRes.data;
  const msPerDay = 86_400_000;

  const data: DashboardData = {
    stats: {
      activeMembers: s?.aktif_uye ?? 0,
      monthIncome: Number(s?.bu_ay_tahsilat ?? 0),
      overdueCount: s?.geciken_odeme ?? 0,
      overdueAmount: Number(s?.geciken_tutar ?? 0),
      renewalsThisWeek: renewing.length,
    },
    sessions: (classesRes.data ?? []).map((c) => ({
      id: c.id,
      title: c.title,
      topic: c.topic ?? "",
      coach: one(c.coach)?.full_name ?? "",
      start: hhmm(c.starts_at),
      minutes: c.duration_min,
      attended: one(c.attendance)?.count ?? 0,
    })),
    overdue: (overdueRes.data ?? []).map((p) => ({
      id: p.id,
      memberId: p.member_id,
      name: one(p.member)?.full_name ?? tx("İsimsiz üye"),
      plan: one(one(p.membership)?.package)?.name ?? (one(p.pt) ? tx("{0} derslik özel ders", one(p.pt).total_lessons) : ""),
      days: Math.round((Date.parse(today) - Date.parse(p.due_date)) / msPerDay),
      // Kalan borç (kısmi tahsilatlar düşülür)
      amount: Number(p.amount_try) - (p.entries ?? []).reduce((t: number, e: { amount_try: number }) => t + Number(e.amount_try), 0),
    })),
    pt: ptRows.map((r) => {
      const pkg = one(r.pt_package);
      return {
        id: r.id,
        time: hhmm(r.scheduled_at),
        minutes: r.duration_min,
        status: r.status,
        coach: one(pkg?.coach)?.full_name ?? "",
        member: one(pkg?.member)?.full_name ?? "",
        left: remaining.get(pkg?.id) ?? 0,
        total: pkg?.total_lessons ?? 0,
      };
    }),
    attendance: weekAttendance(weekRes.data ?? [], `${weekStart}T00:00:00+03:00`),
    renewals: renewing.slice(0, 6).map((m) => ({
      id: m.id,
      name: one(m.member)?.full_name ?? "",
      plan: one(m.package)?.name ?? "",
      date: shortDate(m.end_date),
      daysLeft: Math.round((Date.parse(m.end_date) - Date.parse(today)) / 86_400_000),
    })),
  };

  return (
    <PanelShell me={me}>
      <DashboardView data={data} />
    </PanelShell>
  );
}
