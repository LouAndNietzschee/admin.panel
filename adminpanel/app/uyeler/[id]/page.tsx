import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import MemberDetail, { type MemberDetailData } from "./member-detail";
import { getT } from "@/lib/i18n/server";

const istanbulDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

type Props = { params: Promise<{ id: string }> };

export default function MemberPage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/uyeler" />}>
      <Member {...props} />
    </Suspense>
  );
}

async function Member({ params }: Props) {
  const tx = await getT();
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff) redirect("/");

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const today = istanbulDate();
  const monthAgo = `${addDays(today, -30)}T00:00:00+03:00`;

  const [profileRes, msRes, payRes, attRes, ptRes, pkgRes] = await Promise.all([
    supabase.from("profiles").select("id, full_name, phone, email, notes, created_at, joined_on, user_id").eq("id", id).maybeSingle(),
    supabase
      .from("memberships")
      .select("id, start_date, end_date, package:packages(name), freezes:membership_freezes(id, start_date, end_date, ended_on, days_added)")
      .eq("member_id", id)
      .order("end_date", { ascending: false }),
    supabase
      .from("payments")
      .select("id, amount_try, due_date, status, paid_at, method, membership:memberships(package:packages(name)), pt:pt_packages(total_lessons), entries:payment_entries(amount_try)")
      .eq("member_id", id)
      .order("due_date", { ascending: false }),
    supabase.from("attendance").select("class_id", { count: "exact", head: true }).eq("member_id", id).gte("checked_at", monthAgo),
    supabase.from("pt_remaining").select("pt_package_id, total_lessons, remaining").eq("member_id", id),
    supabase.from("packages").select("id, name, price_try, duration_days").eq("active", true).order("price_try"),
  ]);

  const p = profileRes.data;
  if (!p) notFound();

  const current = msRes.data?.[0];
  const daysLeft = current
    ? Math.round((Date.parse(current.end_date) - Date.parse(today)) / 86_400_000)
    : null;

  // Açık dondurma: bitirilmemiş ve planlanan son günü geçmemiş (başlamış ya da ileri tarihli)
  const openFreeze = (current?.freezes ?? []).find((f) => !f.ended_on && f.end_date >= today);

  // Yenileme varsayılan başlangıcı: üyelik devam ediyorsa bitişin ertesi günü, yoksa bugün
  const renewStart = current && current.end_date >= today ? addDays(current.end_date, 1) : today;

  const data: MemberDetailData = {
    id: p.id,
    name: p.full_name,
    phone: p.phone ?? "",
    email: p.email ?? "",
    notes: p.notes ?? "",
    hasAccount: !!p.user_id,
    joined: p.joined_on ?? p.created_at.slice(0, 10),
    today,
    renewStart,
    current: current
      ? {
          plan: one(current.package)?.name ?? "",
          start: current.start_date,
          end: current.end_date,
          daysLeft: daysLeft!,
          id: current.id,
          freeze: openFreeze
            ? { id: openFreeze.id, start: openFreeze.start_date, end: openFreeze.end_date, days: openFreeze.days_added }
            : null,
        }
      : null,
    history: (msRes.data ?? []).slice(1).map((m) => ({
      id: m.id,
      plan: one(m.package)?.name ?? "",
      start: m.start_date,
      end: m.end_date,
    })),
    payments: (payRes.data ?? []).map((x) => {
      const collected = (x.entries ?? []).reduce((t, e) => t + Number(e.amount_try), 0);
      return {
      id: x.id,
      amount: Number(x.amount_try),
      collected,
      remaining: Math.max(0, Math.round((Number(x.amount_try) - collected) * 100) / 100),
      due: x.due_date,
      paid: x.status === "paid",
      paidAt: x.paid_at ? String(x.paid_at).slice(0, 10) : "",
      method: x.method ?? "",
      plan: one(one(x.membership)?.package)?.name ?? (one(x.pt) ? tx("{0} derslik özel ders", one(x.pt).total_lessons) : ""),
      };
    }),
    attendance30: attRes.count ?? 0,
    pt: (ptRes.data ?? []).filter((x) => x.remaining > 0).map((x) => ({ total: x.total_lessons, left: x.remaining })),
    packages: (pkgRes.data ?? []).map((k) => ({
      id: k.id,
      name: k.name,
      price: Number(k.price_try),
      days: k.duration_days,
    })),
  };

  return (
    <PanelShell me={me}>
      <MemberDetail data={data} canDelete={profile?.role === "admin"} />
    </PanelShell>
  );
}
