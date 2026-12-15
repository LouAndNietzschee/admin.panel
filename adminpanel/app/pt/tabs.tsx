"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Pencil, Plus, UserX } from "lucide-react";
import { primaryBtn } from "@/components/modal";
import { daysBetween, endTime, fmtDate, tl } from "@/lib/format";
import { deleteTemplate, setTemplateActive } from "./actions";
import { TemplateDialog } from "./dialogs";
import type { PtViewData } from "./pt-view";
import { leftOf, plannableOf, type PtPackage, type PtSession, type PtTemplate } from "./types";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

const addDays = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/* =========================================================
   Takvim
   ========================================================= */

export function CalendarTab({
  data,
  onOpen,
  onAdd,
}: {
  data: PtViewData;
  onOpen: (s: PtSession) => void;
  onAdd: (date: string) => void;
}) {
  const tx = useT();
  const [coach, setCoach] = useState<string>("all");
  const days = Array.from({ length: 7 }, (_, i) => addDays(data.weekStart, i));
  const isThisWeek = days.includes(data.today);

  // Filtre: sadece özel dersi ya da grup dersi olan antrenörler
  const coachIds = new Set([...data.packages.map((p) => p.coachId), ...data.classes.map((c) => c.coachId)].filter(Boolean));
  const coachChips = data.coaches.filter((c) => coachIds.has(c.id));

  const weekSessions = data.sessions.filter((s) => days.includes(s.date) && (coach === "all" || s.coachId === coach));
  const weekClasses = data.classes.filter((c) => coach === "all" || c.coachId === coach);

  const href = (w: string) => `/pt?sekme=takvim&hafta=${w}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label={tx("Antrenör filtresi")}>
          {[{ id: "all", name: tx("Bütün antrenörler") }, ...coachChips].map((c) => (
            <button
              key={c.id}
              onClick={() => setCoach(c.id)}
              aria-pressed={coach === c.id}
              className={`h-9 rounded-lg border px-3 text-sm font-medium ${
                coach === c.id ? "border-blaze/60 bg-blaze-dim" : "border-line text-ash hover:text-chalk"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="mr-1 text-sm text-ash">
            {fmtDate(days[0])} – {fmtDate(days[6])}
          </span>
          <Link href={href(addDays(data.weekStart, -7))} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ash hover:text-chalk" aria-label={tx("Önceki hafta")}>
            <ChevronLeft size={17} />
          </Link>
          {!isThisWeek && (
            <Link href="/pt?sekme=takvim" className="flex h-9 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-coal">{tx("Bu hafta")}</Link>
          )}
          <Link href={href(addDays(data.weekStart, 7))} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ash hover:text-chalk" aria-label={tx("Sonraki hafta")}>
            <ChevronRight size={17} />
          </Link>
        </div>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-7">
        {days.map((d) => {
          const items = [
            ...weekSessions.filter((s) => s.date === d).map((s) => ({ kind: "pt" as const, time: s.time, s })),
            ...weekClasses.filter((c) => c.date === d).map((c) => ({ kind: "class" as const, time: c.time, c })),
          ].sort((a, b) => (a.time < b.time ? -1 : 1));
          const isToday = d === data.today;
          const past = d < data.today;

          return (
            <section key={d} className={`flex flex-col rounded-2xl border p-3 lg:min-h-[360px] ${isToday ? "border-blaze/60 bg-blaze-dim" : "border-line bg-coal"}`}>
              <header className="flex items-baseline justify-between px-1 pb-3 lg:flex-col lg:items-start lg:gap-0.5">
                <h3 className="font-display text-xl font-semibold capitalize">{fmtDate(d, { weekday: "long" })}</h3>
                <span className={`text-sm ${isToday ? "font-semibold text-blaze" : "text-ash"}`}>{isToday ? tx("Bugün") : fmtDate(d)}</span>
              </header>

              <ul className="flex-1 space-y-2">
                {items.map((it) =>
                  it.kind === "class" ? (
                    <li key={`c-${it.c.id}`} className="rounded-lg border border-dashed border-line px-2.5 py-2 text-xs text-ash">
                      <span className="tabular-nums">{it.c.time}–{endTime(it.c.time, it.c.minutes)}</span>
                      <span className="block truncate">{tx("Grup:")} {it.c.title}{coach === "all" && it.c.coach ? `, ${it.c.coach.split(" ")[0]}` : ""}</span>
                    </li>
                  ) : (
                    <li key={`s-${it.s.id}`}>
                      <SessionChip s={it.s} today={data.today} showCoach={coach === "all"} onOpen={onOpen} />
                    </li>
                  )
                )}
              </ul>

              {!past && (
                <button
                  onClick={() => onAdd(d)}
                  className="mt-2 flex h-9 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-ash hover:border-hover-line hover:text-chalk"
                >
                  <Plus size={15} /> {tx("Ders")}
                </button>
              )}
            </section>
          );
        })}
      </div>

      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ash">
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-blaze/60 bg-blaze-dim align-middle" />{tx("Planlı özel ders")}</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm bg-iron align-middle" />{tx("Yapıldı")}</span>
        <span><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm border border-dashed border-ash align-middle" />{tx("Grup dersi (antrenör dolu)")}</span>
      </p>
    </div>
  );
}

function SessionChip({ s, today, showCoach, onOpen }: { s: PtSession; today: string; showCoach: boolean; onOpen: (s: PtSession) => void }) {
  const tx = useT();
  const unmarked = s.status === "planned" && s.date < today;
  const cls =
    s.status === "done"
      ? "border-line bg-iron/70"
      : s.status === "no_show"
      ? "border-line bg-ink/40 opacity-70"
      : unmarked
      ? "border-blaze bg-blaze-dim"
      : "border-blaze/50 bg-blaze-dim";

  return (
    <button onClick={() => onOpen(s)} className={`block w-full rounded-lg border p-2.5 text-left transition-colors hover:border-hover-line ${cls}`}>
      <p className="flex items-center justify-between gap-1 text-xs tabular-nums text-ash">
        {s.time}–{endTime(s.time, s.minutes)}
        {s.status === "done" && <Check size={13} className="text-chalk" strokeWidth={3} />}
        {s.status === "no_show" && <UserX size={13} />}
      </p>
      <p className={`mt-0.5 truncate text-sm font-semibold ${s.status === "no_show" ? "line-through" : ""}`}>{s.member}</p>
      {showCoach && s.coach && <p className="truncate text-xs text-ash">{s.coach}</p>}
      {unmarked && <p className="mt-1 text-xs font-medium text-blaze">{tx("İşaretlenmedi")}</p>}
      {s.note && <p className="mt-1 line-clamp-2 text-xs text-ash">{s.note}</p>}
    </button>
  );
}

/* =========================================================
   Öğrenciler
   ========================================================= */

type StudentFilter = "all" | "low" | "expiring" | "unpaid";

export function StudentsTab({
  data,
  onPlan,
  onSell,
}: {
  data: PtViewData;
  onPlan: (pkgId: string) => void;
  onSell: (memberId: string, coachId: string) => void;
}) {
  const tx = useT();
  const [filter, setFilter] = useState<StudentFilter>("all");
  const { today } = data;

  const expired = (p: PtPackage) => !!p.expiresOn && p.expiresOn < today;
  const active = data.packages.filter((p) => leftOf(p) > 0 && !expired(p));
  const ended = data.packages.filter((p) => leftOf(p) <= 0 || expired(p));

  const expiringSoon = (p: PtPackage) => !!p.expiresOn && daysBetween(today, p.expiresOn) <= 14;
  const lists: Record<StudentFilter, PtPackage[]> = {
    all: active,
    low: active.filter((p) => leftOf(p) <= 2),
    expiring: active.filter(expiringSoon),
    unpaid: data.packages.filter((p) => !p.paid),
  };
  const labels: Record<StudentFilter, string> = {
    all: tx("Aktif"),
    low: tx("Dersi azalan"),
    expiring: tx("Süresi dolmak üzere"),
    unpaid: tx("Ödenmemiş"),
  };

  // Son ders tarihleri
  const lastDone = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of data.sessions) if (s.status === "done") m.set(s.pkgId, s.date);
    return m;
  }, [data.sessions]);
  const nextPlanned = useMemo(() => {
    const m = new Map<string, PtSession>();
    for (const s of data.sessions) if (s.status === "planned" && s.date >= today && !m.has(s.pkgId)) m.set(s.pkgId, s);
    return m;
  }, [data.sessions, today]);

  const shown = lists[filter];

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={tx("Öğrenci filtresi")}>
        {(Object.keys(labels) as StudentFilter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium ${
              filter === f ? "border-blaze/60 bg-blaze-dim" : "border-line text-ash hover:text-chalk"
            }`}
          >
            {labels[f]}
            <span className={`tabular-nums ${filter === f ? "text-blaze" : "text-ash/70"}`}>{lists[f].length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-ash">
          {filter === "all" ? tx("Aktif özel ders öğrencisi yok.") : tx("Bu filtreye uyan öğrenci yok.")}
        </p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((p) => {
            const left = leftOf(p);
            const daysToExpire = p.expiresOn ? daysBetween(today, p.expiresOn) : null;
            const next = nextPlanned.get(p.id);
            const last = lastDone.get(p.id);
            return (
              <article key={p.id} className="flex flex-col rounded-2xl border border-line bg-coal p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/pt/${p.id}`} className="block truncate font-display text-2xl font-semibold leading-tight hover:text-chalk">
                      {p.member}
                    </Link>
                    <p className="truncate text-sm text-ash">{p.coach || tx("Antrenör seçilmedi")}</p>
                  </div>
                  {!p.paid && (
                    <Link href="/aidatlar?liste=due" className="shrink-0 rounded-md border border-btn-line bg-btn px-2 py-0.5 text-xs font-semibold text-strong">
                      {tx("Ödenmedi")}
                    </Link>
                  )}
                </div>

                <p className="mt-4 flex items-baseline gap-2">
                  <span className={`font-display text-4xl font-bold tabular-nums ${left <= 2 ? "text-blaze" : ""}`}>{left}</span>
                  <span className="text-ash">/ {p.total} {tx("ders kaldı")}</span>
                </p>
                <Progress p={p} />

                <dl className="mt-4 space-y-1 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash">{tx("Sıradaki ders")}</dt>
                    <dd className={next ? "" : "text-ash"}>{next ? `${fmtDate(next.date)} ${next.time}` : tx("Planlanmadı")}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash">{tx("Son ders")}</dt>
                    <dd className={last ? "" : "text-ash"}>{last ? fmtDate(last) : tx("Henüz yok")}</dd>
                  </div>
                  {daysToExpire !== null && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ash">{tx("Geçerlilik")}</dt>
                      <dd className={daysToExpire <= 14 ? "font-medium text-blaze" : ""}>
                        {daysToExpire === 0 ? tx("Bugün bitiyor") : tx("{0} gün kaldı", daysToExpire)}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
                  <button
                    onClick={() => onPlan(p.id)}
                    disabled={plannableOf(p) <= 0}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-iron disabled:opacity-40"
                    title={plannableOf(p) <= 0 ? tx("Paketteki bütün dersler planlandı") : undefined}
                  >
                    <CalendarPlus size={15} /> {tx("Ders planla")}
                  </button>
                  <Link href={`/pt/${p.id}`} className="ml-auto text-sm font-medium text-ash hover:text-chalk">{tx("Detay")}</Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filter === "all" && ended.length > 0 && (
        <section className="mt-10">
          <h3 className="font-display text-2xl font-semibold tracking-tight text-ash">{tx("Paketi bitenler")}</h3>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-coal px-5">
            {ended.slice(0, 10).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/pt/${p.id}`} className="block truncate font-medium hover:text-chalk">{p.member}</Link>
                  <p className="text-xs text-ash">
                    {leftOf(p) <= 0
                      ? tx("{0} dersin hepsi kullanıldı", p.total)
                      : tx("Süresi {0} tarihinde doldu, {1} ders kullanılmadı", fmtDate(p.expiresOn), leftOf(p))}
                  </p>
                </div>
                <button onClick={() => onSell(p.memberId, p.coachId)} className="h-9 rounded-lg border border-line px-3 text-sm font-medium hover:bg-iron">
                  {tx("Yeni paket sat")}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Her ders için bir çizgi: yapılan, gelinmeyen, planlı, boş */
export function Progress({ p }: { p: PtPackage }) {
  const tx = useT();
  return (
    <>
      <div className="mt-3 flex gap-1" aria-hidden>
        {Array.from({ length: p.total }, (_, i) => {
          const cls =
            i < p.done ? "bg-chalk/60" : i < p.done + p.noShow ? "bg-ash/30" : i < p.done + p.noShow + p.planned ? "bg-blaze/70" : "bg-iron";
          return <span key={i} className={`h-1.5 flex-1 rounded-full ${cls}`} />;
        })}
      </div>
      <p className="mt-2 text-xs text-ash">
        {p.done} {tx("yapıldı")}{p.noShow ? tx(", {0} gelmedi", p.noShow) : ""}{p.planned ? tx(", {0} planlı", p.planned) : ""}
      </p>
    </>
  );
}

/* =========================================================
   Antrenör raporu
   ========================================================= */

export function ReportTab({ data }: { data: PtViewData }) {
  const tx = useT();
  const { month } = data;
  const monthName = (ym: string) =>
    new Intl.DateTimeFormat(loc(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

  const rows = data.coaches
    .map((c) => {
      const mine = data.sessions.filter((s) => s.coachId === c.id && s.date.startsWith(month));
      const done = mine.filter((s) => s.status === "done").length;
      const noShow = mine.filter((s) => s.status === "no_show").length;
      const planned = mine.filter((s) => s.status === "planned").length;
      const students = new Set(mine.map((s) => s.memberId)).size;
      const billable = done + noShow;
      return { coach: c, done, noShow, planned, students, billable, earning: c.rate !== null ? billable * c.rate : null };
    })
    .filter((r) => r.done + r.noShow + r.planned > 0 || r.coach.rate !== null);

  const total = rows.reduce((t, r) => t + (r.earning ?? 0), 0);
  // Ücreti girilmemiş ama dersi olan antrenörler toplama giremez: toplam o zaman eksik (kısmi) gösterilir
  const missing = rows.filter((r) => r.earning === null && r.billable > 0).length;
  const href = (m: string) => `/pt?sekme=rapor&ay=${m}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold capitalize tracking-tight">{monthName(month)}</h3>
        <div className="flex items-center gap-2">
          <Link href={href(shiftMonth(month, -1))} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ash hover:text-chalk" aria-label={tx("Önceki ay")}>
            <ChevronLeft size={17} />
          </Link>
          {month !== data.today.slice(0, 7) && (
            <Link href="/pt?sekme=rapor" className="flex h-9 items-center rounded-lg border border-line px-3 text-sm font-medium hover:bg-coal">{tx("Bu ay")}</Link>
          )}
          <Link href={href(shiftMonth(month, 1))} className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ash hover:text-chalk" aria-label={tx("Sonraki ay")}>
            <ChevronRight size={17} />
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-ash">{tx("Bu ay özel ders yok.")}</p>
      ) : (
        <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-coal">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-ash">
                <th className="px-5 py-3.5 font-medium">{tx("Antrenör")}</th>
                <th className="px-4 py-3.5 text-right font-medium">{tx("Yapılan")}</th>
                <th className="px-4 py-3.5 text-right font-medium">{tx("Gelmeyen")}</th>
                <th className="px-4 py-3.5 text-right font-medium">{tx("Planlı")}</th>
                <th className="px-4 py-3.5 text-right font-medium">{tx("Öğrenci")}</th>
                <th className="px-4 py-3.5 text-right font-medium">{tx("Ders başı")}</th>
                <th className="px-5 py-3.5 text-right font-medium">{tx("Ödenecek")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {rows.map((r) => (
                <tr key={r.coach.id}>
                  <td className="px-5 py-3.5 font-medium">{r.coach.name}</td>
                  <td className="px-4 py-3.5 text-right">{r.done}</td>
                  <td className="px-4 py-3.5 text-right text-ash">{r.noShow}</td>
                  <td className="px-4 py-3.5 text-right text-ash">{r.planned}</td>
                  <td className="px-4 py-3.5 text-right">{r.students}</td>
                  <td className="px-4 py-3.5 text-right">
                    {r.coach.rate !== null ? tl(r.coach.rate) : <Link href="/antrenorler" className="text-blaze hover:underline">{tx("Gir")}</Link>}
                  </td>
                  <td className="px-5 py-3.5 text-right font-semibold">{r.earning !== null ? tl(r.earning) : "—"}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line">
                <td className="px-5 py-3.5 font-semibold" colSpan={6}>
                  {missing > 0 ? tx("Kısmi toplam") : tx("Toplam ödenecek")}
                  {missing > 0 && (
                    <span className="mt-0.5 block text-xs font-normal text-blaze">
                      {tx("Ders başı ücreti girilmeyen {0} antrenör toplama dahil değil.", missing)}
                    </span>
                  )}
                </td>
                <td className="px-5 py-3.5 text-right font-display text-xl font-bold text-blaze tabular-nums">{tl(total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-ash">
        {tx("Ödenecek = (yapılan + gelmeyen ders) × ders başı ücret. Öğrenci gelmese de antrenör derse hazır olduğu için sayılır. Ders başı ücreti Antrenörler sayfasından girilir.")}
      </p>
    </div>
  );
}

/* =========================================================
   Fiyat listesi
   ========================================================= */

export function PricesTab({ templates, canEdit }: { templates: PtTemplate[]; canEdit: boolean }) {
  const tx = useT();
  const router = useRouter();
  const [editing, setEditing] = useState<PtTemplate | "new" | null>(null);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  const run = (fn: () => Promise<{ error?: string } | undefined>) =>
    startTransition(async () => {
      setError("");
      const res = await fn();
      if (res?.error) setError(res.error);
      router.refresh();
    });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-xl text-sm text-ash">
          {tx("Özel ders satarken seçilen hazır paketler. Seçince ders sayısı, fiyat ve kullanım süresi kendiliğinden dolar.")}
        </p>
        {canEdit && (
          <button onClick={() => setEditing("new")} className={`${primaryBtn} h-10`}>
            <Plus size={17} strokeWidth={2.5} /> {tx("Fiyat ekle")}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm">{error}</p>}

      {templates.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-ash">{tx("Fiyat listesi boş.")}</p>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {templates.map((t) => (
            <article key={t.id} className={`rounded-2xl border border-line bg-coal p-5 ${t.active ? "" : "opacity-60"}`}>
              <h3 className="font-display text-2xl font-semibold">{t.name}</h3>
              <p className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-bold tabular-nums">{tl(t.price)}</span>
                <span className="text-ash">/ {t.lessons} {tx("ders")}</span>
              </p>
              <p className="mt-1 text-sm text-ash">
                {tx("Ders başı")} {tl(Math.round(t.price / t.lessons))}, {t.lessonMinutes} {tx("dakika,")} {t.validityDays} {tx("gün içinde kullanılır")}
              </p>
              {!t.active && <p className="mt-2 text-xs font-medium text-ash">{tx("Satışta değil")}</p>}
              {canEdit && (
                <div className="mt-4 flex items-center gap-2 border-t border-line pt-4">
                  <button onClick={() => setEditing(t)} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-iron">
                    <Pencil size={14} /> {tx("Düzenle")}
                  </button>
                  <button onClick={() => run(() => setTemplateActive(t.id, !t.active))} className="h-9 rounded-lg border border-line px-3 text-sm font-medium text-ash hover:text-chalk">
                    {t.active ? tx("Satıştan kaldır") : tx("Satışa aç")}
                  </button>
                  {!t.active && (
                    <button onClick={() => run(() => deleteTemplate(t.id))} className="ml-auto h-9 px-2 text-sm font-medium text-ash hover:text-chalk">{tx("Sil")}</button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {editing && <TemplateDialog key={editing === "new" ? "new" : editing.id} tpl={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
