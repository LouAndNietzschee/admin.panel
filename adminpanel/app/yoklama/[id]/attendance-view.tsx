"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, ChevronLeft, Search, Trash2 } from "lucide-react";
import Modal, { primaryBtn, secondaryBtn } from "@/components/modal";
import { setAttendance } from "../actions";
import PlanBar from "@/components/plan-bar";
import { blockColor, totalMinutes, type Block } from "@/lib/lesson-plan";
import { deleteClass } from "@/app/program/actions";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type AttendanceData = {
  classId: string;
  title: string;
  topic: string;
  plan: Block[];
  date: string;
  time: string;
  minutes: number;
  coach: string;
  present: string[];
  members: { id: string; name: string; membership: "active" | "expired" | "none"; overdue: number }[];
};

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;
const norm = (s: string) => s.toLocaleLowerCase("tr-TR");

const fmtDay = (ymd: string) =>
  new Intl.DateTimeFormat(loc(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`)
  );

export default function AttendanceView({ data }: { data: AttendanceData }) {
  const tx = useT();
  const router = useRouter();
  const [present, setPresent] = useState(() => new Set(data.present));
  const [query, setQuery] = useState("");
  const [onlyPresent, setOnlyPresent] = useState(false);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Dokununca hemen işaretle, arka planda kaydet; hata olursa geri al
  const toggle = (memberId: string) => {
    const next = !present.has(memberId);
    setPresent((s) => {
      const n = new Set(s);
      if (next) n.add(memberId);
      else n.delete(memberId);
      return n;
    });
    setError("");
    startTransition(async () => {
      const res = await setAttendance(data.classId, memberId, next);
      if (res.error) {
        setPresent((s) => {
          const n = new Set(s);
          if (next) n.delete(memberId);
          else n.add(memberId);
          return n;
        });
        setError(tx("Kaydedilemedi: {0}", res.error));
      }
    });
  };

  const shown = useMemo(() => {
    const q = norm(query.trim());
    return data.members.filter((m) => (!q || norm(m.name).includes(q)) && (!onlyPresent || present.has(m.id)));
  }, [data.members, query, onlyPresent, present]);

  const onDelete = async () => {
    setDeleting(true);
    const res = await deleteClass(data.classId);
    if (res?.error) {
      setError(res.error);
      setDeleting(false);
      setDeleteOpen(false);
      return;
    }
    router.push("/program");
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
      <Link href="/yoklama" className="inline-flex items-center gap-1 text-sm font-medium text-ash hover:text-chalk">
        <ChevronLeft size={16} /> {tx("Yoklama")}
      </Link>

      {/* Başlık ve sayaç */}
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm capitalize text-ash">
            {fmtDay(data.date)}, {data.time}
            {data.coach ? `, ${data.coach}` : ""}
          </p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight sm:text-5xl">{data.title}</h1>
          {data.topic && <p className="mt-1 text-lg">{data.topic}</p>}
        </div>
        <div className="text-right" aria-live="polite">
          <p className="font-display text-5xl font-bold leading-none text-blaze tabular-nums">{present.size}</p>
          <p className="mt-1 text-sm text-ash">{tx("kişi geldi")}</p>
        </div>
      </div>

      {/* Ders planı (varsa): hoca derse girerken akışı görsün */}
      {data.plan.length > 0 && (
        <details className="group mt-5 rounded-2xl border border-line bg-coal">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <span className="font-semibold">{tx("Ders akışı")}</span>
            <span className="text-sm tabular-nums text-ash">{totalMinutes(data.plan)} {tx("dk")}</span>
            <PlanBar plan={data.plan} className="ml-auto w-32 sm:w-48" />
            <ChevronDown size={18} className="shrink-0 text-ash transition-transform group-open:rotate-180" />
          </summary>
          <ol className="space-y-2 border-t border-line p-4">
            {data.plan.map((b, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden className={`mt-1 h-4 w-1 shrink-0 rounded-full ${blockColor(i)}`} />
                <div className="min-w-0">
                  <p className="text-sm">
                    <span className="font-semibold">{b.kind}</span> <span className="tabular-nums text-ash">{b.minutes} {tx("dk")}</span>
                  </p>
                  {b.note && <p className="text-sm text-ash">{b.note}</p>}
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t border-line px-4 py-3">
            <Link href={`/program?hafta=${data.date}`} className="text-sm font-semibold text-ash hover:text-chalk">
              {tx("Planı programdan düzenle")}
            </Link>
          </div>
        </details>
      )}

      {/* Arama */}
      <div className="sticky top-16 z-10 -mx-4 mt-6 bg-ink/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tx("Üye ara")}
              aria-label={tx("Üye ara")}
              className="h-11 w-full rounded-lg border border-line bg-coal pl-9 pr-3 placeholder:text-ash/70 focus:border-[#55575c] focus:outline-none"
            />
          </label>
          <button
            onClick={() => setOnlyPresent((v) => !v)}
            aria-pressed={onlyPresent}
            className={`h-11 shrink-0 rounded-lg border px-3.5 text-sm font-medium ${
              onlyPresent ? "border-blaze/60 bg-blaze-dim" : "border-line text-ash hover:text-chalk"
            }`}
          >
            {tx("Sadece gelenler")}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2 text-sm">
            {error}
          </p>
        )}
      </div>

      {/* Üye listesi */}
      {data.members.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-ash">
          {tx("Henüz üye yok. Üye ekleyince burada listelenecek.")}
        </p>
      ) : shown.length === 0 ? (
        <p className="mt-4 px-1 text-sm text-ash">
          {onlyPresent ? tx("Henüz kimse işaretlenmedi.") : tx("Bu isimde üye yok.")}
        </p>
      ) : (
        <ul className="mt-2 space-y-2">
          {shown.map((m) => {
            const on = present.has(m.id);
            return (
              <li key={m.id}>
                <button
                  onClick={() => toggle(m.id)}
                  aria-pressed={on}
                  className={`flex w-full items-center gap-4 rounded-xl border p-3.5 text-left transition-colors ${
                    on ? "border-blaze/60 bg-blaze-dim" : "border-line bg-coal hover:border-ash/40"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-md border ${
                      on ? "border-blaze bg-blaze text-ink" : "border-line"
                    }`}
                  >
                    {on && <Check size={17} strokeWidth={3} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{m.name}</span>
                    {(m.membership !== "active" || m.overdue > 0) && (
                      <span className="mt-0.5 block text-xs text-blaze">
                        {[
                          m.membership === "expired" && tx("Üyeliği bitmiş"),
                          m.membership === "none" && tx("Paketi yok"),
                          m.overdue > 0 && tx("{0} borcu var", tl(m.overdue)),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    )}
                  </span>
                  <span className={`text-sm font-medium ${on ? "text-blaze" : "text-ash/60"}`}>{on ? tx("Geldi") : ""}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-10 flex justify-between border-t border-line pt-6">
        <Link href="/program" className="text-sm font-medium text-ash hover:text-chalk">
          {tx("Ders programına dön")}
        </Link>
        <button onClick={() => setDeleteOpen(true)} className="flex items-center gap-1.5 text-sm font-medium text-ash hover:text-chalk">
          <Trash2 size={15} /> {tx("Dersi sil")}
        </button>
      </div>

      <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={tx("Ders silinsin mi?")}>
        <p className="text-sm text-ash">
          <span className="text-chalk">{data.title}</span> {tx("dersi ve bu dersin yoklaması silinecek. Bu işlem geri alınamaz.")}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button onClick={() => setDeleteOpen(false)} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button onClick={onDelete} disabled={deleting} className={primaryBtn}>{tx("Dersi sil")}</button>
        </div>
      </Modal>
    </main>
  );
}
