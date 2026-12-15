"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock, Check, ClipboardCheck, Plus, TriangleAlert, Users, Wallet } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";
import { WeekAttendance } from "./dashboard-extras";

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
  pt: { id: string; time: string; minutes: number; status: string; coach: string; member: string; left: number; total: number }[];
  renewals: { id: string; name: string; plan: string; date: string; daysLeft: number }[];
  attendance: { avg: number | null; prevAvg: number | null; total: number; top: { title: string; avg: number }[] };
};

/* ------------------------------------------------------------------
   Yardımcılar
------------------------------------------------------------------- */

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toLocaleUpperCase("tr-TR");

// Günün programındaki tek satır: grup dersi ya da özel ders
type Item = {
  key: string;
  kind: "class" | "pt";
  start: string;
  minutes: number;
  title: string;
  sub: string;
  href: string;
  done: boolean; // yoklaması alınmış / tamamlanmış
};

export default function DashboardView({ data }: { data: DashboardData }) {
  const tx = useT();
  const { stats, sessions, overdue, pt, renewals } = data;
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    // Saat sadece tarayıcıda okunur (sunucu ile uyuşmazlık olmasın diye)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const nowMin = now ? now.getHours() * 60 + now.getMinutes() : null;

  // Grup dersleri ve özel dersler tek listede, saat sırasıyla
  const items: Item[] = [
    ...sessions.map((s) => ({
      key: `c-${s.id}`,
      kind: "class" as const,
      start: s.start,
      minutes: s.minutes,
      title: s.title,
      sub: [s.coach, s.topic].filter(Boolean).join(" · "),
      href: `/yoklama/${s.id}`,
      done: s.attended > 0,
    })),
    ...pt.map((p) => ({
      key: `p-${p.id}`,
      kind: "pt" as const,
      start: p.time,
      minutes: p.minutes,
      title: tx("Özel ders · {0}", p.member),
      sub: [p.coach, tx("{0}/{1} ders kaldı", p.left, p.total)].filter(Boolean).join(" · "),
      href: "/pt",
      done: p.status === "done",
    })),
  ].sort((a, b) => toMin(a.start) - toMin(b.start));

  const isPast = (i: Item) => nowMin !== null && toMin(i.start) + i.minutes <= nowMin;
  const nowIndex = nowMin === null ? -1 : items.findIndex((i) => toMin(i.start) + i.minutes > nowMin);
  const doneCount = items.filter((i) => i.done).length;

  const dateLabel = now ? now.toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";

  // Özet: simge + etiket + sayı
  const statItems = [
    { label: tx("Aktif üye"), value: String(stats.activeMembers), icon: Users },
    { label: tx("Bu ay tahsilat"), value: tl(stats.monthIncome), icon: Wallet },
    { label: tx("Geciken aidat"), value: tl(stats.overdueAmount), icon: TriangleAlert },
    { label: tx("7 gün içinde bitecek"), value: String(stats.renewalsThisWeek), icon: CalendarClock },
  ];

  return (
    <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm capitalize text-ash">{dateLabel}</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-[2.1rem]">{tx("Genel bakış")}</h1>
        </div>
        <div className="flex gap-2">
          <Link
            href="/aidatlar"
            className="flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold hover:bg-coal"
          >
            <Wallet size={16} /> {tx("Tahsilat al")}
          </Link>
          <Link
            href="/program"
            className="flex h-10 items-center gap-2 rounded-[10px] border border-chip-line bg-chip px-4 text-sm font-semibold text-strong transition-colors hover:border-btn-line hover:bg-btn"
          >
            <Plus size={16} /> {tx("Ders ekle")}
          </Link>
        </div>
      </div>

      {/* Özet: bilgisayarda tek şerit, telefonda ayrı kutular */}
      <section
        aria-label={tx("Özet")}
        className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-line lg:bg-coal"
      >
        {statItems.map(({ label, value, icon: Icon }, i) => (
          <div
            key={label}
            className={`rounded-xl border border-line bg-coal p-4 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-6 ${
              i > 0 ? "lg:border-l lg:border-line" : ""
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm text-ash">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-ink text-ash">
                <Icon size={16} />
              </span>
              <span className="leading-tight">{label}</span>
            </div>
            <p className="mt-3 font-display text-[1.75rem] font-bold leading-none tracking-tight tabular-nums">
              {value}
            </p>
          </div>
        ))}
      </section>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* ---------- Günün programı: grup + özel ders tek listede ---------- */}
        <section className="rounded-xl border border-line bg-coal">
          <div className="flex items-center justify-between gap-3 px-5 pt-5">
            <h2 className="text-base font-semibold">{tx("Bugünün programı")}</h2>
            <Link href="/program" className="text-sm font-medium text-ash hover:text-chalk">
              {tx("Takvimi gör")}
            </Link>
          </div>
          <p className="px-5 pt-1 text-sm text-ash">
            {items.length
              ? tx("{0} ders · {1} tamamlandı · {2} planlandı", items.length, doneCount, items.length - doneCount)
              : tx("Bugün ders yok")}
          </p>

          {items.length === 0 ? (
            <div className="m-5 rounded-lg border border-dashed border-line px-6 py-10 text-center text-sm text-ash">
              {tx("Ders programına ders eklediğinde burada saat saat görünecek.")}
            </div>
          ) : (
            <ol className="thin-scroll mt-4 max-h-[440px] overflow-y-auto border-t border-line">
              {items.map((i, idx) => (
                <li key={i.key}>
                  {idx === nowIndex && idx > 0 && (
                    <div className="flex items-center gap-2 px-5 py-1" aria-label={tx("Şimdi")}>
                      <span className="h-2 w-2 rounded-full bg-blaze" />
                      <span className="h-px flex-1 bg-blaze/60" />
                      <span className="text-[11px] font-semibold text-blaze tabular-nums">
                        {now?.toLocaleTimeString(loc(), { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  )}
                  <div className={`flex items-center gap-4 border-b border-line/70 px-5 py-3.5 ${isPast(i) && !i.done ? "opacity-70" : ""}`}>
                    <div className="w-12 shrink-0">
                      <p className="font-semibold tabular-nums">{i.start}</p>
                      <p className="text-xs text-ash">{i.minutes} {tx("dk")}</p>
                    </div>
                    <span
                      className={`h-9 w-[3px] shrink-0 rounded-full ${
                        i.done ? "bg-emerald-500" : i.kind === "pt" ? "bg-violet-400" : "bg-blaze"
                      }`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.title}</p>
                      {i.sub && <p className="truncate text-sm text-ash">{i.sub}</p>}
                    </div>
                    {i.done ? (
                      <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-emerald-500">
                        <Check size={15} /> {tx("Tamamlandı")}
                      </span>
                    ) : (
                      <Link
                        href={i.href}
                        className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-ink px-3 text-sm font-semibold hover:border-hover-line"
                      >
                        {i.kind === "class" && <ClipboardCheck size={15} />}
                        {i.kind === "class" ? tx("Yoklama al") : tx("Seansı aç")}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* ---------- Sağ sütun ---------- */}
        <div className="space-y-5">
          <section className="rounded-xl border border-line bg-coal p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{tx("Yaklaşan yenilemeler")}</h2>
              <Link href="/uyeler?durum=ending" className="text-sm font-medium text-ash hover:text-chalk">
                {tx("Tümü")}
              </Link>
            </div>
            {renewals.length === 0 ? (
              <p className="mt-4 text-sm text-ash">{tx("7 gün içinde biten üyelik yok.")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {renewals.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2.5">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-iron text-xs font-semibold text-ash">
                      {initials(r.name)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
                    <span className="shrink-0 text-sm font-medium text-blaze tabular-nums">
                      {r.daysLeft <= 0 ? tx("Bugün bitiyor") : tx("{0} gün kaldı", r.daysLeft)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-line bg-coal p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">{tx("Geciken aidatlar")}</h2>
              <Link href="/aidatlar" className="text-sm font-medium text-ash hover:text-chalk">
                {tx("Tümü")}
              </Link>
            </div>
            {overdue.length === 0 ? (
              <p className="mt-4 text-sm text-ash">{tx("Geciken aidat yok.")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {overdue.map((o) => (
                  <li key={o.id}>
                    <Link href={`/uyeler/${o.memberId}`} className="flex items-center gap-3 py-2.5 hover:text-chalk">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-iron text-xs font-semibold text-ash">
                        {initials(o.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{o.name}</span>
                        <span className="block text-xs text-ash">{tx("{0} gün gecikti", o.days)}</span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-blaze tabular-nums">{tl(o.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <WeekAttendance {...data.attendance} />
        </div>
      </div>
    </main>
  );
}
