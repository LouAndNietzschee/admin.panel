import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { addDays, istanbulToday, mondayOf, toIso } from "@/lib/dates";
import CoachesView, { type CoachRow } from "./coaches-view";
import { getT } from "@/lib/i18n/server";

export default function CoachesPage() {
  return (
    <Suspense fallback={<PanelSkeleton active="/antrenorler" />}>
      <Coaches />
    </Suspense>
  );
}

async function Coaches() {
  const tx = await getT();
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff) redirect("/");

  const weekStart = mondayOf(istanbulToday());

  const [coachRes, classRes, ptRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, phone, email, notes, role, user_id, pt_rate")
      .in("role", ["coach", "admin"])
      .order("full_name"),
    supabase
      .from("classes")
      .select("coach_id")
      .gte("starts_at", toIso(weekStart, "00:00"))
      .lt("starts_at", toIso(addDays(weekStart, 7), "00:00")),
    supabase.from("pt_remaining").select("coach_id, remaining").gt("remaining", 0),
  ]);

  const count = (rows: { coach_id: string | null }[] | null, id: string) =>
    (rows ?? []).filter((r) => r.coach_id === id).length;

  const coaches: CoachRow[] = (coachRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.full_name || tx("İsimsiz"),
    phone: c.phone ?? "",
    email: c.email ?? "",
    branch: c.notes ?? "",
    ptRate: c.pt_rate === null || c.pt_rate === undefined ? null : Number(c.pt_rate),
    isAdmin: c.role === "admin",
    isMe: c.id === profile?.id,
    hasAccount: !!c.user_id,
    classesThisWeek: count(classRes.data, c.id),
    activePt: count(ptRes.data, c.id),
  }));

  return (
    <PanelShell me={me}>
      <CoachesView coaches={coaches} canEdit={profile?.role === "admin"} />
    </PanelShell>
  );
}
