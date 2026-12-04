import { Suspense } from "react";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import { cleanPlan } from "@/lib/lesson-plan";
import PanelSkeleton from "@/components/panel-skeleton";
import { istanbulParts, istanbulToday } from "@/lib/dates";
import AttendanceView, { type AttendanceData } from "./attendance-view";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

type Props = { params: Promise<{ id: string }> };

export default function AttendancePage(props: Props) {
  return (
    <Suspense fallback={<PanelSkeleton active="/yoklama" />}>
      <Attendance {...props} />
    </Suspense>
  );
}

async function Attendance({ params }: Props) {
  await connection();
  const { supabase, isStaff, me } = await getMe();
  if (!isStaff) redirect("/");

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const today = istanbulToday();

  const [classRes, membersRes, presentRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id, title, starts_at, duration_min, topic, plan, coach:profiles!classes_coach_id_fkey(full_name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("id, full_name, memberships(end_date), payments(amount_try, due_date, status)")
      .eq("role", "member")
      .order("full_name"),
    supabase.from("attendance").select("member_id").eq("class_id", id),
  ]);

  const c = classRes.data;
  if (!c) notFound();

  const { date, time } = istanbulParts(c.starts_at);

  const data: AttendanceData = {
    classId: c.id,
    title: c.title,
    topic: c.topic ?? "",
    plan: cleanPlan(c.plan),
    date,
    time,
    minutes: c.duration_min,
    coach: one(c.coach)?.full_name ?? "",
    present: (presentRes.data ?? []).map((r) => r.member_id),
    members: (membersRes.data ?? []).map((m) => {
      const lastEnd = (m.memberships ?? []).map((x) => x.end_date).sort().at(-1) ?? "";
      const overdue = (m.payments ?? [])
        .filter((p) => p.status !== "paid" && p.due_date < today)
        .reduce((t, p) => t + Number(p.amount_try), 0);
      return {
        id: m.id,
        name: m.full_name,
        membership: !lastEnd ? "none" : lastEnd < today ? "expired" : "active",
        overdue,
      };
    }),
  };

  return (
    <PanelShell me={me}>
      <AttendanceView data={data} />
    </PanelShell>
  );
}
