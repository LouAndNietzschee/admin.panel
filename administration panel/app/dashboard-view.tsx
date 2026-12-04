"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, Clock } from "lucide-react";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type DashboardData = {
  stats: {
    activeMembers: number;
    monthIncome: number;
    overdueCount: number;
    overdueAmount: number;
    renewalsThisWeek: number;
  };
  sessions: { id: string; title: string; topic: string; coach: string; start: string; minutes: number; attended: number }[];
  overdue: { id: string; memberId: string; name: string; plan: string; days: number; amount: number }[];
  pt: { id: string; time: string; member: string; left: number; total: number }[];
  renewals: { id: string; name: string; plan: string; date: string }[];
};

type Session = DashboardData["sessions"][number];


/* ------------------------------------------------------------------
   Yardımcılar
------------------------------------------------------------------- */

const DAY_START = 7; // 07:00
const DAY_END = 23; // 23:00

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const fmtEnd = (s: Session) => {
  const end = toMin(s.start) + s.minutes;
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
};

const pctOfDay = (min: number) =>
  ((min - DAY_START * 60) / ((DAY_END - DAY_START) * 60)) * 100;

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

export default function DashboardView({ data }: { data: DashboardData }) {
  const tx = useT();
  const { stats, sessions, overdue, pt: ptToday, renewals } = data;
  const [now, setNow] = useState<Date | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Saat sadece tarayıcıda okunur (sunucu ile uyuşmazlık olmasın diye)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  const nowMin = now ? now.getHours() * 60 + now.getMinutes() : null;

  // Çizelgeyi açılışta "şimdi" çizgisine kaydır
  useEffect(() => {
    const el = timelineRef.current;
    if (!el || nowMin === null) return;
    const x = (pctOfDay(nowMin) / 100) * el.scrollWidth;
    el.scrollLeft = Math.max(0, x - el.clientWidth / 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMin !== null]);
  const nextSession =
    nowMin === null ? null : sessions.find((s) => toMin(s.start) + s.minutes > nowMin) ?? null;

  const statItems = [
    { label: tx("Aktif üye"), value: String(stats.activeMembers), note: tx("Üyeliği devam eden") },
    { label: tx("Bu ay tahsil edilen"), value: tl(stats.monthIncome), note: tx("Bu ay alınan ödemeler") },
    {
      label: tx("Gecikmiş aidat"),
      value: String(stats.overdueCount),
      note: stats.overdueCount ? tx("Toplam {0}", tl(stats.overdueAmount)) : tx("Geciken ödeme yok"),
      alert: stats.overdueCount > 0,
    },
    { label: tx("Bu hafta yenilenecek"), value: String(stats.renewalsThisWeek), note: tx("7 gün içinde") },
  ];

  const isPast = (s: Session) => nowMin !== null && toMin(s.start) + s.minutes <= nowMin;
  const attendLabel = (s: Session) =>
    s.attended > 0 ? tx("{0} kişi geldi", s.attended) : isPast(s) ? tx("Yoklama alınmadı") : tx("Yoklama bekliyor");

  const dateLabel = now
    ? now.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" })
    : "";

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
          {/* Başlık */}
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm capitalize text-ash">{dateLabel}</p>
              <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">
                {sessions.length ? tx("Bugün salonda {0} ders var", sessions.length) : tx("Bugün salonda ders yok")}
              </h1>
            </div>
            {nextSession && nowMin !== null && (
              <p className="flex items-center gap-2 text-sm text-ash">
                <Clock size={15} className="text-blaze" />
                <span>
                  {tx("Sıradaki:")} <span className="font-semibold text-chalk">{nextSession.title}</span>, {nextSession.start}
                </span>
              </p>
            )}
          </div>

          {/* Sayılar — tek şerit */}
          <section
            aria-label={tx("Özet")}
            className="mt-8 grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-coal lg:grid-cols-4"
          >
            {statItems.map((s, i) => (
              <div
                key={s.label}
                className={`p-5 sm:p-6 ${i % 2 === 1 ? "border-l border-line" : ""} ${
                  i >= 2 ? "border-t border-line lg:border-t-0" : ""
                } ${i === 2 ? "lg:border-l" : ""}`}
              >
                <p className="text-sm text-ash">{s.label}</p>
                <p className={`mt-2 font-display text-4xl font-bold tracking-tight ${s.alert ? "text-blaze" : ""}`}>
                  {s.value}
                </p>
                <p className="mt-1 text-xs text-ash">{s.note}</p>
              </div>
            ))}
          </section>

          {/* ---------- Gün çizelgesi (sayfanın ana parçası) ---------- */}
          <section className="mt-6 rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Günün programı")}</h2>
              <Link href="/program" className="text-sm font-medium text-ash hover:text-chalk">
                {tx("Haftayı gör")}
              </Link>
            </div>

            {sessions.length === 0 && (
              <div className="mt-6 rounded-xl border border-dashed border-line px-6 py-10 text-center">
                <p className="font-medium">{tx("Bugün için ders eklenmemiş")}</p>
                <p className="mt-1 text-sm text-ash">{tx("Ders programına ders eklediğinde burada saat saat görünecek.")}</p>
              </div>
            )}

            {/* Masaüstü: yatay zaman çizgisi (yana kaydırılabilir) */}
            <div ref={timelineRef} className={`thin-scroll mt-8 hidden overflow-x-auto pb-3 pt-2 ${sessions.length ? "md:block" : ""}`}>
            <div className="relative min-w-[1600px] px-6">
              {/* saat ölçeği */}
              <div className="relative h-5 text-xs text-ash">
                {Array.from({ length: (DAY_END - DAY_START) / 2 + 1 }, (_, i) => DAY_START + i * 2).map((h) => (
                  <span
                    key={h}
                    className="absolute -translate-x-1/2 tabular-nums"
                    style={{ left: `${pctOfDay(h * 60)}%` }}
                  >
                    {String(h).padStart(2, "0")}:00
                  </span>
                ))}
              </div>

              <div className="relative mt-3 h-36 rounded-xl bg-ink/60">
                {/* saat çizgileri */}
                {Array.from({ length: DAY_END - DAY_START + 1 }, (_, i) => (
                  <div
                    key={i}
                    className="absolute inset-y-0 w-px bg-line/60"
                    style={{ left: `${(i / (DAY_END - DAY_START)) * 100}%` }}
                  />
                ))}

                {sessions.map((s) => {
                  const start = toMin(s.start);
                  const done = isPast(s);
                  const isNext = nextSession?.id === s.id;
                  return (
                    <Link
                      key={s.id}
                      href={`/yoklama/${s.id}`}
                      className={`absolute top-3 bottom-3 flex flex-col justify-between overflow-hidden rounded-lg border p-3 transition-colors hover:border-[#47484d] ${
                        isNext
                          ? "border-blaze bg-blaze-dim"
                          : done
                          ? "border-line bg-iron/50 opacity-70"
                          : "border-line bg-iron"
                      }`}
                      style={{
                        left: `${pctOfDay(start)}%`,
                        width: `${(s.minutes / ((DAY_END - DAY_START) * 60)) * 100}%`,
                      }}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-display text-lg font-semibold leading-tight">{s.title}</p>
                        <p className="truncate text-xs text-ash">
                          {s.start}–{fmtEnd(s)}{s.coach ? `, ${s.coach}` : ""}
                        </p>
                        {s.topic && <p className="mt-1 truncate text-xs font-medium text-chalk/90">{s.topic}</p>}
                      </div>
                      <p className={`truncate text-xs font-medium ${isNext ? "text-blaze" : "text-ash"}`}>
                        {attendLabel(s)}
                      </p>
                    </Link>
                  );
                })}

                {/* şimdi çizgisi */}
                {nowMin !== null && nowMin >= DAY_START * 60 && nowMin <= DAY_END * 60 && (
                  <div
                    className="pointer-events-none absolute -top-2 -bottom-2 z-10 w-0.5 bg-blaze"
                    style={{ left: `${pctOfDay(nowMin)}%` }}
                  >
                    <span className="now-pulse absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-blaze" />
                  </div>
                )}
              </div>
            </div>
            </div>

            {/* Mobil: liste */}
            <ol className="mt-6 space-y-2 md:hidden">
              {sessions.map((s) => {
                const done = isPast(s);
                const isNext = nextSession?.id === s.id;
                return (
                  <li key={s.id}>
                  <Link
                    href={`/yoklama/${s.id}`}
                    className={`flex items-center gap-4 rounded-xl border p-4 ${
                      isNext ? "border-blaze bg-blaze-dim" : "border-line bg-iron/60"
                    } ${done ? "opacity-60" : ""}`}
                  >
                    <span className="w-12 font-display text-xl font-semibold tabular-nums">{s.start}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{s.title}</p>
                      <p className="text-xs text-ash">{s.coach ? `${s.coach}, ` : ""}{s.minutes} {tx("dk")}</p>
                      {s.topic && <p className="mt-0.5 text-sm">{s.topic}</p>}
                    </div>
                    <span className={`text-xs font-medium ${isNext ? "text-blaze" : "text-ash"}`}>
                      {attendLabel(s)}
                    </span>
                  </Link>
                  </li>
                );
              })}
            </ol>

            {nextSession && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <p className="text-sm text-ash">
                  {tx("Sıradaki ders:")} <span className="font-semibold text-chalk">{nextSession.title}</span>, {nextSession.start}
                </p>
                <Link
                  href={`/yoklama/${nextSession.id}`}
                  className="flex h-10 items-center gap-2 rounded-lg border border-[#3a3b3f] bg-[#2a2b2e] px-4 text-sm font-semibold text-[#f3f4f6] hover:bg-[#323337]"
                >
                  <ClipboardCheck size={17} /> {tx("Yoklama al")}
                </Link>
              </div>
            )}
          </section>

          {/* ---------- Alt bölüm ---------- */}
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-5">
            {/* Gecikmiş aidatlar */}
            <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7 lg:col-span-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Gecikmiş aidatlar")}</h2>
                <Link href="/uyeler?durum=gecikmis" className="text-sm font-medium text-ash hover:text-chalk">
                  {tx("Tümü (")}{stats.overdueCount})
                </Link>
              </div>
              {overdue.length === 0 && <Empty text={tx("Gecikmiş aidat yok. Herkes ödemesini zamanında yapmış.")} />}
              <ul className="mt-5 divide-y divide-line">
                {overdue.map((o) => (
                  <li key={o.id} className="flex items-center gap-4 py-3.5">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-iron text-sm font-semibold text-ash">
                      {o.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                    </div>
                    <div className="min-w-0 flex-1">
                      <Link href={`/uyeler/${o.memberId}`} className="block truncate font-medium hover:text-chalk">
                        {o.name}
                      </Link>
                      <p className="text-xs text-ash">{o.plan ? tx("{0} paketi", o.plan) : tx("Paket yok")}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{tl(o.amount)}</p>
                      <p className={`text-xs ${o.days >= 7 ? "text-blaze" : "text-ash"}`}>{o.days} {tx("gün gecikti")}</p>
                    </div>
                    <Link
                      href={`/uyeler/${o.memberId}`}
                      className="ml-1 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ash hover:border-[#47484d] hover:text-chalk"
                    >
                      {tx("Ödeme al")}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <div className="space-y-6 lg:col-span-2">
              {/* Özel dersler */}
              <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
                <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Bugünkü özel dersler")}</h2>
                {ptToday.length === 0 && <Empty text={tx("Bugün özel ders yok.")} />}
                <ul className="mt-5 space-y-4">
                  {ptToday.map((p) => (
                    <li key={p.id} className="flex items-center gap-4">
                      <span className="w-12 font-display text-lg font-semibold tabular-nums text-ash">{p.time}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{p.member}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-iron">
                            <div
                              className={`h-full rounded-full ${p.left <= 2 ? "bg-blaze" : "bg-ash/60"}`}
                              style={{ width: `${p.total ? (p.left / p.total) * 100 : 0}%` }}
                            />
                          </div>
                          <span className={`text-xs tabular-nums ${p.left <= 2 ? "text-blaze" : "text-ash"}`}>
                            {p.left} {tx("ders kaldı")}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Yenilemeler */}
              <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
                <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Bu hafta yenilenecek")}</h2>
                {renewals.length === 0 && <Empty text={tx("Bu hafta biten üyelik yok.")} />}
                <ul className="mt-4 divide-y divide-line">
                  {renewals.map((r) => (
                    <li key={r.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-medium">{r.name}</p>
                        <p className="text-xs text-ash">{r.plan}</p>
                      </div>
                      <span className="rounded-md bg-iron px-2.5 py-1 text-xs font-medium tabular-nums">{r.date}</span>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
    </main>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ash">{text}</p>;
}
