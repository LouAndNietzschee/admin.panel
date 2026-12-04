import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { istanbulToday } from "@/lib/dates";
import PackagesView, { type PackageRow } from "./packages-view";

export default function PackagesPage() {
  return (
    <Suspense fallback={<PanelSkeleton active="/paketler" />}>
      <Packages />
    </Suspense>
  );
}

async function Packages() {
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff) redirect("/");

  const today = istanbulToday();
  const [pkgRes, msRes] = await Promise.all([
    supabase.from("packages").select("id, name, price_try, duration_days, includes_videos, active").order("price_try"),
    supabase.from("memberships").select("package_id, end_date"),
  ]);

  const activeCount = new Map<string, number>();
  const usedIds = new Set<string>();
  for (const m of msRes.data ?? []) {
    usedIds.add(m.package_id);
    if (m.end_date >= today) activeCount.set(m.package_id, (activeCount.get(m.package_id) ?? 0) + 1);
  }

  const packages: PackageRow[] = (pkgRes.data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price_try),
    days: p.duration_days,
    videos: p.includes_videos,
    active: p.active,
    activeMembers: activeCount.get(p.id) ?? 0,
    used: usedIds.has(p.id),
  }));

  return (
    <PanelShell me={me}>
      <PackagesView packages={packages} canEdit={profile?.role === "admin"} />
    </PanelShell>
  );
}
