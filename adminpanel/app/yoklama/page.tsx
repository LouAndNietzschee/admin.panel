import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PlanBar from "@/components/plan-bar";
import { cleanPlan } from "@/lib/lesson-plan";
import PanelSkeleton from "@/components/panel-skeleton";
import { addDays, istanbulParts, istanbulToday, toIso } from "@/lib/dates";
import { getT } from "@/lib/i18n/server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const one = (x: any) => (Array.isArray(x) ? x[0] : x);

export default function AttendanceIndex() {
  return (
    <Suspense fallback={<PanelSkeleton active="/yoklama" />}>
      <TodayClasses />
    </Suspense>
  );
}

async function TodayClasses() {
  const tx = await getT();
  await connection();
  const { supabase, isStaff, me } = await getMe();
  if (!isStaff) redirect("/");

  const today = istanbulToday();
  const { data } = await supabase
    .from("classes")
    .select("id, title, starts_at, duration_min, topic, plan, coach:profiles!classes_coach_id_fkey(full_name), attendance(count)")
    .gte("starts_at", toIso(today, "00:00"))
    .lt("starts_at", toIso(addDays(today, 1), "00:00"))
    .order("starts_at");

  const classes = (data ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    topic: c.topic ?? "",
    plan: cleanPlan(c.plan),
    time: istanbulParts(c.starts_at).time,
    minutes: c.duration_min,
    coach: one(c.coach)?.full_name ?? "",
    attended: one(c.attendance)?.count ?? 0,
  }));

  return (
    <PanelShell me={me}>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Yoklama")}</h1>
        <p className="mt-1 text-ash">{tx("Yoklama almak istediğin derse dokun.")}</p>

        {classes.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-line px-6 py-14 text-center">
            <CalendarDays size={28} className="mx-auto text-ash" />
            <p className="mt-3 font-medium">{tx("Bugün ders yok")}</p>
            <p className="mt-1 text-sm text-ash">{tx("Ders programından bugüne ders ekleyebilirsin.")}</p>
            <Link href="/program" className="mt-5 inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-coal">
              {tx("Ders programına git")}
            </Link>
          </div>
        ) : (
          <ul className="mt-8 space-y-3">
            {classes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/yoklama/${c.id}`}
                  className="flex items-center gap-5 rounded-2xl border border-line bg-coal p-5 transition-colors hover:border-hover-line"
                >
                  <span className="w-16 font-display text-3xl font-bold tabular-nums">{c.time}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-2xl font-semibold leading-tight">{c.title}</p>
                    <p className="text-sm text-ash">
                      {c.minutes} {tx("dakika")}{c.coach ? `, ${c.coach}` : ""}
                    </p>
                    {c.topic && <p className="mt-1.5 font-medium">{c.topic}</p>}
                    <PlanBar plan={c.plan} className="mt-2 max-w-xs" />
                  </div>
                  <span className={`text-sm font-medium ${c.attended ? "text-blaze" : "text-ash"}`}>
                    {c.attended ? tx("{0} kişi geldi", c.attended) : tx("Yoklama alınmadı")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </PanelShell>
  );
}
