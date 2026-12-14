import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import MembersView, { type Filter } from "./members-view";
import { loadMemberRows } from "@/lib/member-rows";

const istanbulDate = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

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

  const members = await loadMemberRows(supabase, today);

  const filters: Filter[] = ["all", "active", "ending", "overdue", "expired", "frozen", "none"];
  const initialFilter = (filters.includes(durum as Filter) ? durum : durum === "gecikmis" ? "overdue" : "all") as Filter;

  return (
    <PanelShell me={me}>
      <MembersView members={members} initialQuery={q} initialFilter={initialFilter} />
    </PanelShell>
  );
}
