import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { addDays, isYmd, istanbulParts, istanbulToday, mondayOf, toIso } from "@/lib/dates";
import { one } from "@/lib/format";
import { loadPackages, loadPeople, loadTemplates } from "./data";
import PtView, { type Tab } from "./pt-view";
import type { ClassSlot } from "./types";

type Props = { searchParams: Promise<{ sekme?: string; hafta?: string; ay?: string }> };

export default function PtPage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/pt" />}>
      <Pt {...props} />
    </Suspense>
  );
}

const tabs: Tab[] = ["takvim", "ogrenciler", "rapor", "fiyatlar"];

async function Pt({ searchParams }: Props) {
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff) redirect("/");

  const sp = await searchParams;
  const today = istanbulToday();
  const weekStart = mondayOf(sp.hafta && isYmd(sp.hafta) ? sp.hafta : today);
  const month = sp.ay && /^\d{4}-\d{2}$/.test(sp.ay) ? sp.ay : today.slice(0, 7);
  const tab = tabs.includes(sp.sekme as Tab) ? (sp.sekme as Tab) : "takvim";

  const [{ packages, sessions }, { coaches, members }, templates, classRes] = await Promise.all([
    loadPackages(supabase),
    loadPeople(supabase),
    loadTemplates(supabase),
    supabase
      .from("classes")
      .select("id, title, starts_at, duration_min, coach_id, coach:profiles!classes_coach_id_fkey(full_name)")
      .gte("starts_at", toIso(weekStart, "00:00"))
      .lt("starts_at", toIso(addDays(weekStart, 7), "00:00"))
      .order("starts_at"),
  ]);

  const classes: ClassSlot[] = (classRes.data ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    ...istanbulParts(c.starts_at),
    minutes: c.duration_min,
    coachId: c.coach_id ?? "",
    coach: one(c.coach)?.full_name ?? "",
  }));

  return (
    <PanelShell me={me}>
      <PtView
        data={{ today, weekStart, month, tab, packages, sessions, classes, coaches, members, templates }}
        canEdit={profile?.role === "admin"}
      />
    </PanelShell>
  );
}
