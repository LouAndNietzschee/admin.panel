"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ClipboardCheck, Loader2, Plus, Trash2, X } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import PlanBar from "@/components/plan-bar";
import { blockColor, MAX_BLOCKS, totalMinutes, type Block } from "@/lib/lesson-plan";
import { deleteClass, deleteClassSeries, deleteLessonTemplate, saveClassPlan, saveLessonTemplate } from "./actions";
import { useT } from "@/lib/i18n/client";

const smallBtn =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-sm font-semibold hover:bg-iron disabled:opacity-60";

export type Template = { id: string; name: string; topic: string; plan: Block[] };
export type PlanClass = {
  id: string;
  title: string;
  date: string;
  time: string;
  minutes: number;
  coach: string;
  topic: string;
  plan: Block[];
  attended?: number;
};

const errorBox = (msg?: string) =>
  msg ? <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{msg}</p> : null;

// ---------- Ders planı ----------
export function ClassPlanDialog({
  item,
  dateLabel,
  templates,
  onClose,
}: {
  item: PlanClass;
  dateLabel: string;
  templates: Template[];
  onClose: () => void;
}) {
  const tx = useT();
  const router = useRouter();
  const [topic, setTopic] = useState(item.topic);
  const [blocks, setBlocks] = useState<Block[]>(item.plan);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [tplName, setTplName] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [series, setSeries] = useState(false);
  const [pending, start] = useTransition();

  const total = totalMinutes(blocks);
  const diff = total - item.minutes;

  const update = (i: number, patch: Partial<Block>) => setBlocks((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const move = (i: number, dir: -1 | 1) =>
    setBlocks((bs) => {
      const j = i + dir;
      if (j < 0 || j >= bs.length) return bs;
      const next = [...bs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const applyTemplate = (id: string) => {
    const t = templates.find((x) => x.id === id);
    if (!t) return;
    setBlocks(t.plan.map((b) => ({ ...b })));
    if (t.topic && !topic.trim()) setTopic(t.topic);
  };

  const save = () =>
    start(async () => {
      setError("");
      const res = await saveClassPlan(item.id, topic, blocks);
      if (res?.error) return setError(res.error);
      onClose();
      router.refresh();
    });

  const remove = () =>
    start(async () => {
      setError("");
      const res = series ? await deleteClassSeries(item.id) : await deleteClass(item.id);
      if (res?.error) return setError(res.error);
      onClose();
      router.refresh();
    });

  const saveTemplate = () =>
    start(async () => {
      setError("");
      const res = await saveLessonTemplate(tplName ?? "", topic, blocks);
      if (res?.error) return setError(res.error);
      setSaved(tx("\"{0}\" şablon olarak kaydedildi.", tplName));
      setTplName(null);
      router.refresh();
    });

  return (
    <Modal open onClose={onClose} title={item.title} description={tx("{0}, {1}, {2} dk{3}", dateLabel, item.time, item.minutes, item.coach ? `, ${item.coach}` : "")}>
      <div className="space-y-5">
        <div>
          <label htmlFor="p_topic" className="mb-1.5 block text-sm font-medium">{tx("Konu")}</label>
          <input id="p_topic" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={80} placeholder={tx("Örn. Kapalı guarddan süpürme")} className={inputCls} />
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
            <span className="text-sm font-medium">{tx("Ders akışı")}</span>
            {templates.length > 0 && (
              <select
                aria-label={tx("Şablondan doldur")}
                value=""
                onChange={(e) => applyTemplate(e.target.value)}
                className="h-9 rounded-lg border border-line bg-ink px-2.5 text-sm text-ash"
              >
                <option value="">{tx("Şablondan doldur…")}</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>

          {blocks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-ash">
              {tx("Dersi istediğin gibi bölümlere ayır. Her bölüme bir ad, süre ve not ver.")}
            </p>
          ) : (
            <ol className="space-y-2">
              {blocks.map((b, i) => (
                <li key={i} className="rounded-xl border border-line bg-ink/60 p-2.5">
                  <div className="flex items-center gap-2">
                    <span aria-hidden className={`h-8 w-1 shrink-0 rounded-full ${blockColor(i)}`} />
                    <input
                      aria-label={tx("Bölüm adı")}
                      value={b.kind}
                      onChange={(e) => update(i, { kind: e.target.value })}
                      maxLength={40}
                      autoFocus={!b.kind}
                      placeholder={tx("Bölüm adı")}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-coal px-3 text-sm placeholder:text-ash/50 focus:border-[#55575c] focus:outline-none"
                    />
                    <div className="flex h-9 items-center rounded-lg border border-line bg-coal pr-2">
                      <input
                        aria-label={tx("Dakika")}
                        type="number"
                        min={1}
                        max={240}
                        value={b.minutes}
                        onChange={(e) => update(i, { minutes: Math.max(0, Number(e.target.value) || 0) })}
                        className="h-full w-12 bg-transparent text-right text-sm tabular-nums focus:outline-none"
                      />
                      <span className="ml-1 text-xs text-ash">{tx("dk")}</span>
                    </div>
                    <div className="flex shrink-0">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={tx("Yukarı taşı")} className="grid h-9 w-8 place-items-center text-ash hover:text-chalk disabled:opacity-30">
                        <ArrowUp size={15} />
                      </button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === blocks.length - 1} aria-label={tx("Aşağı taşı")} className="grid h-9 w-8 place-items-center text-ash hover:text-chalk disabled:opacity-30">
                        <ArrowDown size={15} />
                      </button>
                      <button type="button" onClick={() => setBlocks((bs) => bs.filter((_, j) => j !== i))} aria-label={tx("Bölümü sil")} className="grid h-9 w-8 place-items-center text-ash hover:text-chalk">
                        <X size={16} />
                      </button>
                    </div>
                  </div>
                  <input
                    aria-label={tx("Not")}
                    value={b.note}
                    onChange={(e) => update(i, { note: e.target.value })}
                    maxLength={300}
                    placeholder={tx("Ne çalışılacak? Örn. jab-cross-hook, 3×2 dk")}
                    className="mt-2 h-9 w-full rounded-lg border border-transparent bg-transparent px-3 text-sm placeholder:text-ash/50 focus:border-line focus:bg-coal focus:outline-none"
                  />
                </li>
              ))}
            </ol>
          )}

          {blocks.length < MAX_BLOCKS && (
            <button
              type="button"
              onClick={() => setBlocks((bs) => [...bs, { kind: "", minutes: 10, note: "" }])}
              className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line text-sm text-ash hover:border-[#47484d] hover:text-chalk"
            >
              <Plus size={15} /> {tx("Bölüm ekle")}
            </button>
          )}
          {blocks.length > 0 && (
            <>
              <PlanBar plan={blocks.filter((b) => b.minutes > 0)} className="mt-4" />
              <p className={`mt-2 text-sm tabular-nums ${diff > 0 ? "text-blaze" : "text-ash"}`}>
                {tx("Toplam")} {total} {tx("dk / ders")} {item.minutes} {tx("dk")}
                {diff > 0 && tx(", {0} dk fazla", diff)}
                {diff < 0 && tx(", {0} dk boşluk", -diff)}
              </p>
            </>
          )}
        </div>

        {blocks.length > 0 &&
          (tplName === null ? (
            <button type="button" onClick={() => setTplName(topic.trim() || item.title)} className="text-sm font-semibold text-ash hover:text-chalk">
              {tx("Bu akışı şablon olarak kaydet")}
            </button>
          ) : (
            <div className="flex gap-2">
              <input
                aria-label={tx("Şablon adı")}
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                maxLength={60}
                autoFocus
                className="h-10 w-full rounded-lg border border-line bg-ink px-3.5 text-sm focus:border-[#55575c] focus:outline-none"
              />
              <button type="button" disabled={pending} onClick={saveTemplate} className={`${smallBtn} h-10 shrink-0`}>{tx("Kaydet")}</button>
              <button type="button" onClick={() => setTplName(null)} aria-label={tx("Vazgeç")} className="grid h-10 w-10 shrink-0 place-items-center text-ash hover:text-chalk">
                <X size={18} />
              </button>
            </div>
          ))}
        {saved && <p role="status" className="text-sm text-ash">{saved}</p>}
        {errorBox(error)}

        {confirmDelete ? (
          <div className="space-y-4 rounded-xl border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 p-4">
            <p className="text-sm">
              {tx("Bu ders ve yoklaması silinecek. Bu işlem geri alınamaz.")}
              {(item.attended ?? 0) > 0 && (
                <span className="mt-1 block text-[#ff8a8d]">{tx("Bu derste {0} kişinin yoklaması var.", item.attended ?? 0)}</span>
              )}
            </p>
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" checked={series} onChange={(e) => setSeries(e.target.checked)} className="h-4 w-4 accent-[#ff6b6b]" />
              {tx("Sonraki haftalardaki aynı dersleri de sil")}
            </label>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setConfirmDelete(false)} className={secondaryBtn}>{tx("Vazgeç")}</button>
              <button
                type="button"
                disabled={pending}
                onClick={remove}
                className="flex h-11 items-center justify-center gap-2 rounded-lg border border-[#ff6b6b]/40 bg-[#ff6b6b]/15 px-5 text-sm font-semibold text-[#ffb3b3] hover:bg-[#ff6b6b]/25 disabled:opacity-60"
              >
                {pending && <Loader2 size={17} className="animate-spin" />} {series ? tx("Hepsini sil") : tx("Dersi sil")}
              </button>
            </div>
          </div>
        ) : (
        <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center">
          <div className="flex items-center justify-center gap-5 sm:mr-auto">
            <Link href={`/yoklama/${item.id}`} className="flex items-center gap-2 text-sm font-semibold text-ash hover:text-chalk">
              <ClipboardCheck size={16} /> {tx("Yoklamayı aç")}
            </Link>
            <button type="button" onClick={() => setConfirmDelete(true)} className="flex items-center gap-2 text-sm font-semibold text-ash hover:text-[#ff8a8d]">
              <Trash2 size={16} /> {tx("Dersi sil")}
            </button>
          </div>
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button
            type="button"
            disabled={pending || blocks.some((b) => b.minutes < 1 || !b.kind.trim())}
            onClick={save}
            className={primaryBtn}
          >
            {pending && <Loader2 size={17} className="animate-spin" />} {tx("Planı kaydet")}
          </button>
        </div>
        )}
      </div>
    </Modal>
  );
}

// ---------- Şablonlar ----------
export function TemplatesDialog({ templates, onClose }: { templates: Template[]; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");

  const remove = (id: string) =>
    start(async () => {
      const res = await deleteLessonTemplate(id);
      if (res?.error) return setError(res.error);
      router.refresh();
    });

  return (
    <Modal open onClose={onClose} title={tx("Plan şablonları")} description={tx("Bir dersin planını açıp “Bu akışı şablon olarak kaydet” ile yeni şablon eklersin.")}>
      {templates.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-ash">
          {tx("Henüz şablon yok. Sık kullandığın bir ders akışını kaydedince burada görünür.")}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {templates.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{t.name}</p>
                <p className="truncate text-sm text-ash">
                  {t.topic ? `${t.topic}, ` : ""}
                  {t.plan.length} {tx("bölüm,")} {totalMinutes(t.plan)} {tx("dk")}
                </p>
                <PlanBar plan={t.plan} className="mt-2 max-w-60" />
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() => remove(t.id)}
                aria-label={tx("{0} şablonunu sil", t.name)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ash hover:bg-iron hover:text-chalk"
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <div className="mt-3">{errorBox(error)}</div>}
    </Modal>
  );
}
