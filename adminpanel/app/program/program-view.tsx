"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronLeft, ChevronRight, Copy, Loader2, Plus } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import PlanBar from "@/components/plan-bar";
import type { Block } from "@/lib/lesson-plan";
import { addClass, copyPreviousWeek, type ActionState } from "./actions";
import { ClassPlanDialog, TemplatesDialog, type PlanClass, type Template } from "./plan-dialogs";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

const headerBtn =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-iron disabled:opacity-60";

export type ProgramData = {
  today: string;
  weekStart: string;
  classes: {
    id: string;
    title: string;
    date: string;
    time: string;
    minutes: number;
    coach: string;
    attended: number;
    topic: string;
    plan: Block[];
  }[];
  coaches: { id: string; name: string }[];
  templates: Template[];
};

const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const fmt = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(loc(), { ...opts, timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

const endTime = (time: string, minutes: number) => {
  const [h, m] = time.split(":").map(Number);
  const t = h * 60 + m + minutes;
  return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

// Sık kullanılan ders adları (hızlı seçim)
const presets = ["BJJ Fundamentals", "BJJ İleri", "Güreş", "Judo", "MMA", "Kick boks", "Kondisyon", "Sparring"];

export default function ProgramView({ data }: { data: ProgramData }) {
  const tx = useT();
  const [addOpen, setAddOpen] = useState(false);
  const [addDate, setAddDate] = useState(data.today);
  const [planFor, setPlanFor] = useState<PlanClass | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [copyMsg, setCopyMsg] = useState("");
  const [copying, startCopy] = useTransition();
  const router = useRouter();

  const unplanned = data.classes.filter((c) => !c.topic && c.plan.length === 0).length;
  const copyPrev = () =>
    startCopy(async () => {
      const res = await copyPreviousWeek(data.weekStart);
      if (res?.error) return setCopyMsg(res.error);
      setCopyMsg(
        res?.copied ? tx("Geçen haftadan {0} dersin planı kopyalandı.", res.copied) : tx("Geçen hafta bu derslerle eşleşen bir plan bulunamadı."),
      );
      router.refresh();
    });

  const days = Array.from({ length: 7 }, (_, i) => addDays(data.weekStart, i));
  const weekEnd = days[6];
  const isThisWeek = days.includes(data.today);

  const openAdd = (date: string) => {
    setAddDate(date < data.today ? data.today : date);
    setAddOpen(true);
  };

  const sameMonth = data.weekStart.slice(5, 7) === weekEnd.slice(5, 7);
  const rangeLabel = sameMonth
    ? `${fmt(data.weekStart, { day: "numeric" })}–${fmt(weekEnd, { day: "numeric", month: "long", year: "numeric" })}`
    : `${fmt(data.weekStart, { day: "numeric", month: "short" })} – ${fmt(weekEnd, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Ders programı")}</h1>
          <p className="mt-1 text-ash">
            {rangeLabel}, {data.classes.length} {tx("ders")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/program?hafta=${addDays(data.weekStart, -7)}`}
            className="grid h-10 w-10 place-items-center rounded-lg border border-line text-ash hover:text-chalk"
            aria-label={tx("Önceki hafta")}
          >
            <ChevronLeft size={18} />
          </Link>
          {!isThisWeek && (
            <Link href="/program" className="flex h-10 items-center rounded-lg border border-line px-3.5 text-sm font-medium hover:bg-coal">
              {tx("Bu hafta")}
            </Link>
          )}
          <Link
            href={`/program?hafta=${addDays(data.weekStart, 7)}`}
            className="grid h-10 w-10 place-items-center rounded-lg border border-line text-ash hover:text-chalk"
            aria-label={tx("Sonraki hafta")}
          >
            <ChevronRight size={18} />
          </Link>
          {unplanned > 0 && (
            <button onClick={copyPrev} disabled={copying} className={headerBtn} title={tx("Aynı gün, saat ve addaki derslerin planını geçen haftadan alır")}>
              {copying ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />} {tx("Geçen haftadan kopyala")}
            </button>
          )}
          <button onClick={() => setTemplatesOpen(true)} className={headerBtn}>
            <BookOpen size={15} /> {tx("Şablonlar")}
          </button>
          <button onClick={() => openAdd(isThisWeek ? data.today : data.weekStart)} className={`${primaryBtn} h-10`}>
            <Plus size={17} strokeWidth={2.5} /> {tx("Ders ekle")}
          </button>
        </div>
      </div>

      {copyMsg && (
        <p role="status" className="mt-4 text-sm text-ash">{copyMsg}</p>
      )}

      {/* Hafta: masaüstünde 7 sütun, telefonda alt alta */}
      <div className="mt-8 grid gap-3 lg:grid-cols-7">
        {days.map((d) => {
          const list = data.classes.filter((c) => c.date === d);
          const isToday = d === data.today;
          const isPast = d < data.today;
          return (
            <section
              key={d}
              className={`flex min-h-0 flex-col rounded-2xl border p-3 lg:min-h-[420px] ${
                isToday ? "border-blaze/60 bg-blaze-dim" : "border-line bg-coal"
              }`}
            >
              <header className="flex items-baseline justify-between px-1 pb-3 lg:flex-col lg:items-start lg:gap-0.5">
                <h2 className="font-display text-xl font-semibold capitalize">
                  {fmt(d, { weekday: "long" })}
                </h2>
                <span className={`text-sm tabular-nums ${isToday ? "font-semibold text-blaze" : "text-ash"}`}>
                  {isToday ? tx("Bugün") : fmt(d, { day: "numeric", month: "short" })}
                </span>
              </header>

              <ul className="flex-1 space-y-2">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setPlanFor(c)}
                      className={`block w-full rounded-xl border border-line bg-ink/70 p-3 text-left transition-colors hover:border-[#47484d] ${
                        isPast ? "opacity-70" : ""
                      }`}
                    >
                      <p className="font-display text-lg font-semibold leading-tight">{c.title}</p>
                      <p className="mt-0.5 text-xs tabular-nums text-ash">
                        {c.time}–{endTime(c.time, c.minutes)}
                      </p>
                      {c.coach && <p className="text-xs text-ash">{c.coach}</p>}
                      {c.topic ? (
                        <p className="mt-2 text-sm font-medium leading-snug">{c.topic}</p>
                      ) : (
                        c.plan.length === 0 && !isPast && <p className="mt-2 text-xs text-ash/60">{tx("Plan ekle")}</p>
                      )}
                      <PlanBar plan={c.plan} className="mt-2" />
                      {c.attended > 0 && <p className="mt-1.5 text-xs font-medium text-blaze">{c.attended} {tx("kişi geldi")}</p>}
                    </button>
                  </li>
                ))}
              </ul>

              {!isPast && (
                <button
                  onClick={() => openAdd(d)}
                  className="mt-2 flex h-9 items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-ash hover:border-[#47484d] hover:text-chalk"
                >
                  <Plus size={15} /> {tx("Ekle")}
                </button>
              )}
            </section>
          );
        })}
      </div>

      {planFor && (
        <ClassPlanDialog
          key={planFor.id}
          item={planFor}
          dateLabel={fmt(planFor.date, { weekday: "long", day: "numeric", month: "long" })}
          templates={data.templates}
          onClose={() => setPlanFor(null)}
        />
      )}
      {templatesOpen && <TemplatesDialog templates={data.templates} onClose={() => setTemplatesOpen(false)} />}

      {addOpen && (
        <AddClassDialog
          key={addDate}
          coaches={data.coaches}
          date={addDate}
          onClose={() => setAddOpen(false)}
        />
      )}
    </main>
  );
}

function AddClassDialog({
  coaches,
  date,
  onClose,
}: {
  coaches: ProgramData["coaches"];
  date: string;
  onClose: () => void;
}) {
  const tx = useT();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await addClass(prev, fd);
    if (res?.ok) {
      onClose();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);

  return (
    <Modal open onClose={onClose} title={tx("Ders ekle")} description={tx("İstersen her hafta aynı saatte tekrarlatabilirsin.")}>
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="c_title" className="mb-1.5 block text-sm font-medium">{tx("Ders")}</label>
          <input
            id="c_title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
            placeholder={tx("Örn. BJJ Fundamentals")}
            className={inputCls}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setTitle(p)}
                className={`rounded-md border px-2.5 py-1 text-xs ${
                  title === p ? "border-blaze text-chalk" : "border-line text-ash hover:text-chalk"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="c_date" className="mb-1.5 block text-sm font-medium">{tx("Tarih")}</label>
            <input id="c_date" name="date" type="date" defaultValue={date} required className={`${inputCls} [color-scheme:dark]`} />
          </div>
          <div>
            <label htmlFor="c_time" className="mb-1.5 block text-sm font-medium">{tx("Saat")}</label>
            <input id="c_time" name="time" type="time" defaultValue="19:00" step={900} required className={`${inputCls} [color-scheme:dark]`} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="c_duration" className="mb-1.5 block text-sm font-medium">{tx("Süre")}</label>
            <select id="c_duration" name="duration" defaultValue="90" className={inputCls}>
              {[45, 60, 75, 90, 120].map((m) => (
                <option key={m} value={m}>{m} {tx("dakika")}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="c_coach" className="mb-1.5 block text-sm font-medium">{tx("Antrenör")}</label>
            <select id="c_coach" name="coach_id" defaultValue="" className={inputCls}>
              <option value="">{tx("Seçilmedi")}</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="c_weeks" className="mb-1.5 block text-sm font-medium">{tx("Tekrar")}</label>
          <select id="c_weeks" name="weeks" defaultValue="1" className={inputCls}>
            <option value="1">{tx("Sadece bu tarih")}</option>
            <option value="4">{tx("4 hafta boyunca her hafta")}</option>
            <option value="8">{tx("8 hafta boyunca her hafta")}</option>
            <option value="12">{tx("12 hafta boyunca her hafta")}</option>
          </select>
        </div>

        {state?.error && (
          <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{state.error}</p>
        )}

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {tx("Dersi ekle")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
