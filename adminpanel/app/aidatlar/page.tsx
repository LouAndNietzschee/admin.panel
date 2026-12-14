import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { istanbulToday } from "@/lib/dates";
import { loadDuesRows } from "@/lib/dues-rows";
import DuesView, { type DuesData, type Tab } from "./dues-view";
import { getT } from "@/lib/i18n/server";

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

  const rows = await loadDuesRows(supabase, tx);

  // Son 6 ayın tahsilatı (seçili ay dahil)
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
  const income = months.map((m) => ({
    month: m,
    // Gelir tahsilat tarihine göre: kısmi ödemeler alındığı ayda sayılır
    total: rows.reduce((t, r) => t + r.entries.filter((e) => e.date.startsWith(m)).reduce((u, e) => u + e.amount, 0), 0),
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
