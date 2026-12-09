import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import MembersView, { type MemberRow, type Filter } from "./members-view";

const istanbulDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

type Props = { searchParams: Promise<{ q?: string; durum?: string }> };

export default function MembersPage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/uyeler" />}>
      <Members {...props} />
    </Suspense>
  );
}

async function Members({ searchParams }: Props) {
  await connection();
  const { supabase, isStaff, me } = await getMe();
  if (!isStaff) redirect("/");

  const { q = "", durum = "" } = await searchParams;
  const today = istanbulDate();
  const dayMs = 86_400_000;

  const { data, error } = await supabase
    .from("profiles")
    .select(
      "id, full_name, phone, email, created_at, user_id, memberships(start_date, end_date, package:packages(name)), payments(amount_try, due_date, status)"
    )
    .eq("role", "member")
    .order("full_name");

  if (error) console.error("Üyeler okunamadı:", error.message);

  const members: MemberRow[] = (data ?? []).map((p) => {
    // En son biten üyelik = güncel üyelik
    const ms = [...(p.memberships ?? [])].sort((a, b) => (a.end_date < b.end_date ? 1 : -1))[0];
    const overdue = (p.payments ?? []).filter((x) => x.status !== "paid" && x.due_date < today);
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
      overdueAmount: overdue.reduce((t, x) => t + Number(x.amount_try), 0),
    };
  });

  const filters: Filter[] = ["all", "active", "ending", "expired", "overdue"];
  const initialFilter = (filters.includes(durum as Filter) ? durum : durum === "gecikmis" ? "overdue" : "all") as Filter;

  return (
    <PanelShell me={me}>
      <MembersView members={members} initialQuery={q} initialFilter={initialFilter} />
    </PanelShell>
  );
}
