"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Plus, RotateCcw, UserX } from "lucide-react";
import { primaryBtn, secondaryBtn } from "@/components/modal";
import { endTime } from "@/lib/format";
import { setSessionStatus } from "./actions";
import { ScheduleDialog, SellDialog, SessionDialog } from "./dialogs";
import { CalendarTab, PricesTab, ReportTab, StudentsTab } from "./tabs";
import { leftOf, type ClassSlot, type Coach, type Member, type PtPackage, type PtSession, type PtTemplate } from "./types";
import { useT } from "@/lib/i18n/client";

export type Tab = "takvim" | "ogrenciler" | "rapor" | "fiyatlar";

export type PtViewData = {
  today: string;
  weekStart: string;
  month: string;
  tab: Tab;
  packages: PtPackage[];
  sessions: PtSession[];
  classes: ClassSlot[];
  coaches: Coach[];
  members: Member[];
  templates: PtTemplate[];
};

const tabLabels: Record<Tab, string> = {
  takvim: "Takvim",
  ogrenciler: "Öğrenciler",
  rapor: "Antrenör raporu",
  fiyatlar: "Fiyat listesi",
};

export default function PtView({ data, canEdit }: { data: PtViewData; canEdit: boolean }) {
  const tx = useT();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(data.tab);
  const [sellFor, setSellFor] = useState<{ memberId?: string; coachId?: string } | null>(null);
  const [planFor, setPlanFor] = useState<{ pkgId?: string; date?: string } | null>(null);
  const [openSession, setOpenSession] = useState<PtSession | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const { today } = data;
  const todays = data.sessions.filter((s) => s.date === today);
  const activeStudents = data.packages.filter((p) => leftOf(p) > 0 && (!p.expiresOn || p.expiresOn >= today));

  const quick = (s: PtSession, status: "planned" | "no_show") => {
    setBusyId(s.id);
    startTransition(async () => {
      await setSessionStatus(s.id, status);
      setBusyId(null);
      router.refresh();
    });
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    const url = new URL(window.location.href);
    url.searchParams.set("sekme", t);
    window.history.replaceState(null, "", url);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Özel dersler")}</h1>
          <p className="mt-1 text-ash">
            {activeStudents.length} {tx("aktif öğrenci,")} {data.sessions.filter((s) => s.status === "planned" && s.date >= today).length} {tx("planlı ders")}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPlanFor({})} className={`${secondaryBtn} flex h-10 items-center gap-2`}>
            <CalendarPlus size={16} /> {tx("Ders planla")}
          </button>
          <button onClick={() => setSellFor({})} className={`${primaryBtn} h-10`}>
            <Plus size={17} strokeWidth={2.5} /> {tx("Özel ders sat")}
          </button>
        </div>
      </div>

      {/* Bugün */}
      <section className="mt-6 rounded-2xl border border-line bg-coal p-5 sm:p-6">
        <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Bugün")}</h2>
        <p className="mt-1 text-sm text-ash">{tx("Saati geçen dersler kendiliğinden yapıldı sayılır. Öğrenci gelmediyse Gelmedi'ye bas.")}</p>
        {todays.length === 0 ? (
          <p className="mt-2 text-sm text-ash">{tx("Bugün planlı özel ders yok.")}</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {todays.map((s) => (
              <li key={s.id} className="flex items-center gap-3 rounded-xl border border-line bg-ink/60 p-3">
                <button onClick={() => setOpenSession(s)} className="min-w-0 flex-1 text-left">
                  <p className="font-display text-xl font-semibold tabular-nums">
                    {s.time}
                    <span className="ml-1.5 font-sans text-xs font-normal text-ash">–{endTime(s.time, s.minutes)}</span>
                  </p>
                  <p className="truncate font-medium">{s.member}</p>
                  <p className="truncate text-xs text-ash">
                    {s.coach || tx("Antrenör seçilmedi")}
                    {s.status === "done" && <span className="text-chalk/70">{tx(", yapıldı")}</span>}
                    {s.status === "no_show" && <span className="text-danger-fg">{tx(", gelmedi")}</span>}
                  </p>
                </button>
                {s.status === "no_show" ? (
                  <button
                    onClick={() => quick(s, "planned")}
                    disabled={busyId === s.id}
                    className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ash hover:text-chalk disabled:opacity-50"
                    title={tx("Geldi olarak düzelt")}
                  >
                    <RotateCcw size={13} /> {tx("Geri al")}
                  </button>
                ) : (
                  <button
                    onClick={() => quick(s, "no_show")}
                    disabled={busyId === s.id}
                    className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ash hover:text-chalk disabled:opacity-50"
                  >
                    <UserX size={14} /> {tx("Gelmedi")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Sekmeler */}
      <div className="mt-8 flex gap-2 overflow-x-auto border-b border-line" role="tablist">
        {(Object.keys(tabLabels) as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => switchTab(t)}
            className={`-mb-px shrink-0 border-b-2 px-3 pb-3 pt-1 text-sm font-semibold transition-colors ${
              tab === t ? "border-blaze text-chalk" : "border-transparent text-ash hover:text-chalk"
            }`}
          >
            {tx(tabLabels[t])}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === "takvim" && (
          <CalendarTab data={data} onOpen={setOpenSession} onAdd={(date) => setPlanFor({ date })} />
        )}
        {tab === "ogrenciler" && (
          <StudentsTab
            data={data}
            onPlan={(pkgId) => setPlanFor({ pkgId })}
            onSell={(memberId, coachId) => setSellFor({ memberId, coachId })}
          />
        )}
        {tab === "rapor" && <ReportTab data={data} />}
        {tab === "fiyatlar" && <PricesTab templates={data.templates} canEdit={canEdit} />}
      </div>

      {data.packages.length === 0 && tab !== "fiyatlar" && (
        <p className="mt-6 text-center text-sm text-ash">
          {tx("Başlamak için")} <button onClick={() => setSellFor({})} className="font-semibold text-blaze hover:underline">{tx("bir öğrenciye özel ders sat")}</button>.
          {" "}{tx("Fiyatları")} <Link href="/pt?sekme=fiyatlar" onClick={() => setTab("fiyatlar")} className="text-chalk underline">{tx("fiyat listesinden")}</Link> {tx("ayarlayabilirsin.")}
        </p>
      )}

      {sellFor && (
        <SellDialog
          members={data.members}
          coaches={data.coaches}
          templates={data.templates}
          memberId={sellFor.memberId}
          coachId={sellFor.coachId}
          onClose={() => setSellFor(null)}
        />
      )}
      {planFor && (
        <ScheduleDialog packages={data.packages} pkgId={planFor.pkgId} date={planFor.date} today={today} onClose={() => setPlanFor(null)} />
      )}
      {openSession && <SessionDialog key={openSession.id} session={openSession} today={today} onClose={() => setOpenSession(null)} />}
    </main>
  );
}
