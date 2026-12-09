import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { istanbulParts, istanbulToday } from "@/lib/dates";
import DuesView, { type DuesData, type Tab } from "./dues-view";
import { getT } from "@/lib/i18n/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

type Props = { searchParams: Promise<{ ay?: string; liste?: string }> };

export default function DuesPage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/aidatlar" />}>
      <Dues {...props} />
    </Suspense>
  );
}

async function Dues({ searchParams }: Props) {
  const tx = await getT();
  await connection();
  const { supabase, isStaff, me } = await getMe();
  if (!isStaff) redirect("/");

  const { ay, liste } = await searchParams;
  const today = istanbulToday();
  const thisMonth = today.slice(0, 7);
  const month = ay && /^\d{4}-\d{2}$/.test(ay) ? ay : thisMonth;

  const { data, error } = await supabase
    .from("payments")
    .select(
      "id, member_id, amount_try, due_date, status, paid_at, method, member:profiles!payments_member_id_fkey(full_name), membership:memberships(package:packages(name)), pt:pt_packages(total_lessons)"
    )
    .order("due_date", { ascending: false });
  if (error) console.error("Ödemeler okunamadı:", error.message);

  const rows = (data ?? []).map((p) => ({
    id: p.id,
    memberId: p.member_id,
    name: one(p.member)?.full_name ?? tx("İsimsiz üye"),
    plan: one(one(p.membership)?.package)?.name ?? (one(p.pt) ? tx("{0} derslik özel ders", one(p.pt).total_lessons) : ""),
    amount: Number(p.amount_try),
    due: p.due_date,
    paid: p.status === "paid",
    paidDate: p.paid_at ? istanbulParts(p.paid_at).date : "",
    method: p.method ?? "",
  }));

  // Son 6 ayın tahsilatı (seçili ay dahil)
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const income = months.map((m) => ({
    month: m,
    total: rows.filter((r) => r.paid && r.paidDate.startsWith(m)).reduce((t, r) => t + r.amount, 0),
  }));

  const tabs: Tab[] = ["overdue", "due", "paid"];

  const payload: DuesData = {
    today,
    month,
    thisMonth,
    tab: tabs.includes(liste as Tab) ? (liste as Tab) : "overdue",
    rows,
    income,
  };

  return (
    <PanelShell me={me}>
      <DuesView data={payload} />
    </PanelShell>
  );
}
