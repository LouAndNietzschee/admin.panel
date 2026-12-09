import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { istanbulToday } from "@/lib/dates";
import { loadPackages, loadPeople } from "../data";
import PackageDetail from "./package-detail";

type Props = { params: Promise<{ id: string }> };

export default function PackagePage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/pt" />}>
      <Package {...props} />
    </Suspense>
  );
}

async function Package({ params }: Props) {
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff) redirect("/");

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ packages, sessions }, { coaches }] = await Promise.all([loadPackages(supabase, id), loadPeople(supabase)]);
  const pkg = packages[0];
  if (!pkg) notFound();

  return (
    <PanelShell me={me}>
      <PackageDetail pkg={pkg} sessions={sessions} coaches={coaches} today={istanbulToday()} canDelete={profile?.role === "admin"} />
    </PanelShell>
  );
}
