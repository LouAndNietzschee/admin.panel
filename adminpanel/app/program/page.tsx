import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import { addDays, isYmd, istanbulParts, istanbulToday, mondayOf, toIso } from "@/lib/dates";
import { cleanPlan } from "@/lib/lesson-plan";
import ProgramView, { type ProgramData } from "./program-view";
import { getT } from "@/lib/i18n/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

type Props = { searchParams: Promise<{ hafta?: string }> };

export default function ProgramPage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/program" />}>
      <Program {...props} />
    </Suspense>
  );
}

async function Program({ searchParams }: Props) {
  const tx = await getT();
  await connection();
  const { supabase, isStaff, me } = await getMe();
  if (!isStaff) redirect("/");

  const { hafta } = await searchParams;
  const today = istanbulToday();
  const weekStart = mondayOf(hafta && isYmd(hafta) ? hafta : today);
  const weekEnd = addDays(weekStart, 7);

  const [classesRes, coachesRes, templatesRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id, title, starts_at, duration_min, topic, plan, coach:profiles!classes_coach_id_fkey(full_name), attendance(count)")
      .gte("starts_at", toIso(weekStart, "00:00"))
      .lt("starts_at", toIso(weekEnd, "00:00"))
      .order("starts_at"),
    supabase.from("profiles").select("id, full_name").in("role", ["coach", "admin"]).order("full_name"),
    supabase.from("lesson_templates").select("id, name, topic, plan").order("name"),
  ]);

  const data: ProgramData = {
    today,
    weekStart,
    classes: (classesRes.data ?? []).map((c) => {
      const { date, time } = istanbulParts(c.starts_at);
      return {
        id: c.id,
        title: c.title,
        date,
        time,
        minutes: c.duration_min,
        coach: one(c.coach)?.full_name ?? "",
        attended: one(c.attendance)?.count ?? 0,
        topic: c.topic ?? "",
        plan: cleanPlan(c.plan),
      };
    }),
    coaches: (coachesRes.data ?? []).map((c) => ({ id: c.id, name: c.full_name || tx("İsimsiz") })),
    templates: (templatesRes.data ?? []).map((t) => ({ id: t.id, name: t.name, topic: t.topic ?? "", plan: cleanPlan(t.plan) })),
  };

  return (
    <PanelShell me={me}>
      <ProgramView data={data} />
    </PanelShell>
  );
}
