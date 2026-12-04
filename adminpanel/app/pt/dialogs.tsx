"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Loader2, RotateCcw, UserX } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import { endTime, fmtDate, methodLabel, tl } from "@/lib/format";
import {
  cancelSession,
  rescheduleSession,
  saveSessionNote,
  saveTemplate,
  scheduleSessions,
  sellPtPackage,
  setSessionStatus,
  updatePtPackage,
  type ActionState,
} from "./actions";
import { plannableOf, statusLabel, type Coach, type Member, type PtPackage, type PtSession, type PtTemplate } from "./types";
import { useT } from "@/lib/i18n/client";

/* ---------- Ortak parçalar ---------- */

function useCloseOnOk(fn: (prev: ActionState, fd: FormData) => Promise<ActionState>, onClose: () => void) {
  const router = useRouter();
  return useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await fn(prev, fd);
    if (res?.ok) {
      onClose();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);
}

function ErrorBox({ text }: { text?: string }) {
  return text ? (
    <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{text}</p>
  ) : null;
}

/** Çakışma listesi + "yine de ekle" */
function Conflicts({ list, pending, label }: { list?: string[]; pending: boolean; label: string }) {
  const tx = useT();
  if (!list?.length) return null;
  return (
    <div role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 p-4 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle size={16} className="text-blaze" /> {tx("Çakışma var")}
      </p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-ash">
        {list.slice(0, 6).map((c) => (
          <li key={c}>{c}</li>
        ))}
        {list.length > 6 && <li>{tx("ve")} {list.length - 6} {tx("çakışma daha")}</li>}
      </ul>
      <button type="submit" name="force" value="1" disabled={pending} className="mt-3 text-sm font-semibold text-blaze hover:underline">
        {label}
      </button>
    </div>
  );
}

function Buttons({ onClose, pending, label, disabled }: { onClose: () => void; pending: boolean; label: string; disabled?: boolean }) {
  const tx = useT();
  return (
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
      <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
      <button type="submit" disabled={pending || disabled} className={primaryBtn}>
        {pending && <Loader2 size={17} className="animate-spin" />} {label}
      </button>
    </div>
  );
}

const Label = ({ htmlFor, children }: { htmlFor?: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">{children}</label>
);

/* =========================================================
   Özel ders sat
   ========================================================= */

// Sayı kutuları: sadece rakam, baştaki sıfırlar silinir ("02" → "2")
const onlyDigits = (v: string) => v.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 4);

export function SellDialog({
  members,
  coaches,
  templates,
  memberId = "",
  coachId = "",
  onClose,
}: {
  members: Member[];
  coaches: Coach[];
  templates: PtTemplate[];
  memberId?: string;
  coachId?: string;
  onClose: () => void;
}) {
  const tx = useT();
  const [state, action, pending] = useCloseOnOk(sellPtPackage, onClose);
  const active = templates.filter((t) => t.active);
  const first = active.find((t) => t.lessons === 10) ?? active[0];

  const [tplId, setTplId] = useState(first?.id ?? "custom");
  const [lessons, setLessons] = useState(String(first?.lessons ?? 10));
  const [price, setPrice] = useState(first ? String(first.price) : "");
  const [validity, setValidity] = useState(String(first?.validityDays ?? 90));
  const [minutes, setMinutes] = useState(first?.lessonMinutes ?? 60);
  const [paidNow, setPaidNow] = useState(true);

  const pick = (t: PtTemplate | null) => {
    setTplId(t?.id ?? "custom");
    if (t) {
      setLessons(String(t.lessons));
      setPrice(String(t.price));
      setValidity(String(t.validityDays));
      setMinutes(t.lessonMinutes);
    }
  };

  const lessonCount = Number(lessons);
  const perLesson = lessonCount > 0 && Number(price) > 0 ? Math.round(Number(price) / lessonCount) : 0;

  return (
    <Modal open onClose={onClose} title={tx("Özel ders sat")} description={tx("Ödemesi Aidatlar'a da işlenir.")}>
      <form action={action} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="sl_member">{tx("Öğrenci")}</Label>
            <select id="sl_member" name="member_id" defaultValue={memberId} required className={inputCls}>
              <option value="" disabled>{tx("Üye seç")}</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="sl_coach">{tx("Antrenör")}</Label>
            <select id="sl_coach" name="coach_id" defaultValue={coachId} className={inputCls}>
              <option value="">{tx("Seçilmedi")}</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-sm font-medium">{tx("Paket")}</p>
          <div className="flex flex-wrap gap-2">
            {active.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => pick(t)}
                className={`rounded-lg border px-3 py-2 text-left text-sm ${
                  tplId === t.id ? "border-blaze bg-blaze-dim" : "border-line text-ash hover:text-chalk"
                }`}
              >
                <span className="block font-semibold text-chalk">{t.name}</span>
                <span className="text-xs">{tl(t.price)}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => pick(null)}
              className={`rounded-lg border px-3 py-2 text-sm ${tplId === "custom" ? "border-blaze bg-blaze-dim" : "border-line text-ash hover:text-chalk"}`}
            >
              {tx("Özel")}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="sl_lessons">{tx("Ders sayısı")}</Label>
            <input id="sl_lessons" name="lessons" inputMode="numeric" value={lessons}
              onChange={(e) => { setLessons(onlyDigits(e.target.value)); setTplId("custom"); }} required className={inputCls} />
          </div>
          <div>
            <Label htmlFor="sl_price">{tx("Toplam fiyat (₺)")}</Label>
            <input id="sl_price" name="price" inputMode="decimal" value={price}
              onChange={(e) => { setPrice(e.target.value.replace(/[^\d.,]/g, "").replace(/^0+(?=\d)/, "")); setTplId("custom"); }} required className={inputCls} />
          </div>
          <div>
            <Label htmlFor="sl_validity">{tx("Kullanım süresi (gün)")}</Label>
            <input id="sl_validity" name="validity_days" inputMode="numeric" value={validity}
              onChange={(e) => { setValidity(onlyDigits(e.target.value)); setTplId("custom"); }} required className={inputCls} />
          </div>
          <div>
            <Label htmlFor="sl_minutes">{tx("Ders süresi")}</Label>
            <select id="sl_minutes" name="lesson_minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={inputCls}>
              {[30, 45, 60, 75, 90].map((m) => (
                <option key={m} value={m}>{m} {tx("dakika")}</option>
              ))}
            </select>
          </div>
        </div>
        {perLesson > 0 && <p className="-mt-1 text-xs text-ash">{tx("Ders başına")} {tl(perLesson)}</p>}

        <div>
          <Label htmlFor="sl_note">{tx("Hedef ya da not")} <span className="font-normal text-ash">{tx("(isteğe bağlı)")}</span></Label>
          <input id="sl_note" name="note" placeholder={tx("Örn. Şubat maçına hazırlık, güreş ağırlıklı")} className={inputCls} />
        </div>

        <div className="rounded-lg border border-line bg-ink/60 p-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="checkbox" name="paid_now" checked={paidNow} onChange={(e) => setPaidNow(e.target.checked)} className="h-4 w-4 accent-[#ff6b1a]" />
            {tx("Ödemeyi şimdi aldım")}
          </label>
          {paidNow && (
            <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={tx("Ödeme yöntemi")}>
              {Object.entries(methodLabel).map(([v, l], i) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="method" value={v} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="block rounded-md border border-line px-3 py-1.5 text-sm text-ash peer-checked:border-blaze peer-checked:text-chalk peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blaze">
                    {l}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        <ErrorBox text={state?.error} />
        <Buttons onClose={onClose} pending={pending} label={tx("Paketi sat")} />
      </form>
    </Modal>
  );
}

/* =========================================================
   Ders planla (tek ya da tekrarlı)
   ========================================================= */

const weekdayChips = [
  [1, "Pzt"], [2, "Sal"], [3, "Çar"], [4, "Per"], [5, "Cum"], [6, "Cmt"], [0, "Paz"],
] as const;

export function ScheduleDialog({
  packages,
  pkgId,
  date,
  today,
  onClose,
}: {
  packages: PtPackage[];
  pkgId?: string;
  date?: string;
  today: string;
  onClose: () => void;
}) {
  const tx = useT();
  const [state, action, pending] = useCloseOnOk(scheduleSessions, onClose);
  const choices = packages.filter((p) => plannableOf(p) > 0 && (!p.expiresOn || p.expiresOn >= today));
  const [selected, setSelected] = useState(pkgId ?? choices[0]?.id ?? "");
  const pkg = packages.find((p) => p.id === selected);
  const max = pkg ? plannableOf(pkg) : 0;

  const [repeat, setRepeat] = useState(false);
  const [days, setDays] = useState<number[]>([]);
  const [count, setCount] = useState(String(max));
  const [duration, setDuration] = useState(pkg?.lessonMinutes ?? 60);

  const choose = (id: string) => {
    setSelected(id);
    const p = packages.find((x) => x.id === id);
    if (p) {
      setCount(String(plannableOf(p)));
      setDuration(p.lessonMinutes);
    }
  };

  const toggleDay = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d]));

  if (!choices.length && !pkg) {
    return (
      <Modal open onClose={onClose} title={tx("Ders planla")}>
        <p className="text-sm text-ash">{tx("Planlanabilecek dersi olan aktif paket yok. Önce bir öğrenciye özel ders sat.")}</p>
        <div className="mt-6 flex justify-end">
          <button onClick={onClose} className={secondaryBtn}>{tx("Kapat")}</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open onClose={onClose} title={tx("Ders planla")} description={pkg ? tx("{0}, {1} ders daha planlanabilir.", pkg.member, max) : undefined}>
      <form action={action} className="space-y-4">
        <div>
          <Label htmlFor="sc_pkg">{tx("Öğrenci")}</Label>
          <select id="sc_pkg" name="pt_package_id" value={selected} onChange={(e) => choose(e.target.value)} className={inputCls}>
            {choices.map((p) => (
              <option key={p.id} value={p.id}>
                {p.member}{p.coach ? `, ${p.coach}` : ""} ({plannableOf(p)} {tx("ders)")}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label htmlFor="sc_date">{repeat ? tx("Başlangıç") : tx("Tarih")}</Label>
            <input id="sc_date" name="date" type="date" defaultValue={date && date >= today ? date : today} min={today} required className={`${inputCls} px-2.5 [color-scheme:dark]`} />
          </div>
          <div>
            <Label htmlFor="sc_time">{tx("Saat")}</Label>
            <input id="sc_time" name="time" type="time" defaultValue="18:00" step={900} required className={`${inputCls} px-2.5 [color-scheme:dark]`} />
          </div>
          <div>
            <Label htmlFor="sc_dur">{tx("Süre")}</Label>
            <select id="sc_dur" name="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={`${inputCls} px-2.5`}>
              {[30, 45, 60, 75, 90].map((m) => (
                <option key={m} value={m}>{m} {tx("dk")}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-ink/60 p-4">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} className="h-4 w-4 accent-[#ff6b1a]" />
            {tx("Her hafta aynı günlerde tekrarla")}
          </label>
          {repeat && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx("Günler")}>
                {weekdayChips.map(([d, l]) => (
                  <label key={d} className="cursor-pointer">
                    <input type="checkbox" name="weekdays" value={d} checked={days.includes(d)} onChange={() => toggleDay(d)} className="peer sr-only" />
                    <span className="block w-12 rounded-md border border-line py-1.5 text-center text-sm text-ash peer-checked:border-blaze peer-checked:bg-blaze-dim peer-checked:text-chalk peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blaze">
                      {tx(l)}
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex items-center gap-3 text-sm">
                <input name="count" inputMode="numeric" value={count} onChange={(e) => setCount(onlyDigits(e.target.value))} aria-label={tx("Ders sayısı")} className="h-10 w-20 rounded-lg border border-line bg-ink px-3 focus:border-[#55575c] focus:outline-none" />
                <span className="text-ash">{tx("ders planlanacak (en fazla")} {max})</span>
              </div>
            </div>
          )}
        </div>

        {pkg?.expiresOn && <p className="text-xs text-ash">{tx("Paket {0} tarihine kadar geçerli.", fmtDate(pkg.expiresOn, { day: "numeric", month: "long" }))}</p>}

        <ErrorBox text={state?.error} />
        <Conflicts list={state?.conflicts} pending={pending} label={tx("Çakışmaya rağmen ekle")} />
        <Buttons onClose={onClose} pending={pending} label={repeat ? tx("{0} dersi planla", count) : tx("Dersi ekle")} disabled={!pkg || (repeat && !days.length)} />
      </form>
    </Modal>
  );
}

/* =========================================================
   Ders detayı: durum, not, ertele, iptal
   ========================================================= */

export function SessionDialog({ session, today, onClose }: { session: PtSession; today: string; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [note, setNote] = useState(session.note);
  const [savedNote, setSavedNote] = useState(session.note);
  const [moving, setMoving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moveState, moveAction, movePending] = useCloseOnOk(rescheduleSession, onClose);

  const run = (fn: () => Promise<ActionState>, close = true) =>
    startTransition(async () => {
      setError("");
      const res = await fn();
      if (res?.error) return setError(res.error);
      router.refresh();
      if (close) onClose();
    });

  const past = session.date < today;
  const when = `${fmtDate(session.date, { weekday: "long", day: "numeric", month: "long" })}, ${session.time}–${endTime(session.time, session.minutes)}`;

  return (
    <Modal open onClose={onClose} title={session.member} description={`${when}${session.coach ? `, ${session.coach}` : ""}`}>
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-lg border border-line bg-ink/60 px-4 py-3 text-sm">
          <span className="text-ash">{tx("Durum")}</span>
          <span className={`font-semibold ${session.status === "done" ? "text-chalk" : session.status === "no_show" ? "text-ash" : "text-blaze"}`}>
            {tx(statusLabel[session.status])}
            {session.status === "planned" && past ? tx(", işaretlenmedi") : ""}
          </span>
        </div>

        {/* Durum düğmeleri */}
        <div className="grid grid-cols-2 gap-2">
          {session.status !== "done" && (
            <button onClick={() => run(() => setSessionStatus(session.id, "done"))} disabled={busy} className={`${primaryBtn} px-3`}>
              <Check size={16} strokeWidth={2.5} /> {tx("Yapıldı")}
            </button>
          )}
          {session.status !== "no_show" && (
            <button onClick={() => run(() => setSessionStatus(session.id, "no_show"))} disabled={busy} className={`${secondaryBtn} flex items-center justify-center gap-2 px-3`}>
              <UserX size={16} /> {tx("Gelmedi")}
            </button>
          )}
          {session.status !== "planned" && (
            <button onClick={() => run(() => setSessionStatus(session.id, "planned"))} disabled={busy} className={`${secondaryBtn} flex items-center justify-center gap-2 px-3`}>
              <RotateCcw size={15} /> {tx("Planlıya döndür")}
            </button>
          )}
        </div>
        {session.status === "planned" && (
          <p className="-mt-2 text-xs text-ash">{tx("Gelmedi işaretlenirse öğrencinin ders hakkı düşer.")}</p>
        )}

        {/* Ders notu */}
        <div>
          <Label htmlFor="ss_note">{tx("Ders notu")}</Label>
          <textarea
            id="ss_note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={tx("Örn. Single leg girişleri, guard pass drill. Sonraki derste: kafes güreşi.")}
            className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 text-sm placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none"
          />
          {note !== savedNote && (
            <button
              onClick={() =>
                run(async () => {
                  const res = await saveSessionNote(session.id, note);
                  if (!res?.error) setSavedNote(note);
                  return res;
                }, false)
              }
              disabled={busy}
              className="mt-2 text-sm font-semibold text-blaze hover:underline"
            >
              {tx("Notu kaydet")}
            </button>
          )}
        </div>

        {/* Ertele */}
        {session.status === "planned" && (
          <div className="border-t border-line pt-4">
            {!moving ? (
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <button onClick={() => setMoving(true)} className="font-medium text-ash hover:text-chalk">{tx("Ertele")}</button>
                {!confirmCancel ? (
                  <button onClick={() => setConfirmCancel(true)} className="font-medium text-ash hover:text-chalk">{tx("Dersi iptal et")}</button>
                ) : (
                  <span className="flex flex-wrap items-center gap-3">
                    <span className="text-ash">{tx("Ders silinir, hakkı öğrenciye geri döner.")}</span>
                    <button onClick={() => run(() => cancelSession(session.id))} disabled={busy} className="font-semibold text-blaze hover:underline">{tx("İptal et")}</button>
                    <button onClick={() => setConfirmCancel(false)} className="text-ash hover:text-chalk">{tx("Vazgeç")}</button>
                  </span>
                )}
              </div>
            ) : (
              <form action={moveAction} className="space-y-3">
                <input type="hidden" name="id" value={session.id} />
                <p className="text-sm font-medium">{tx("Yeni zaman")}</p>
                <div className="grid grid-cols-3 gap-3">
                  <input name="date" type="date" defaultValue={session.date} required aria-label={tx("Tarih")} className={`${inputCls} px-2.5 [color-scheme:dark]`} />
                  <input name="time" type="time" defaultValue={session.time} step={900} required aria-label={tx("Saat")} className={`${inputCls} px-2.5 [color-scheme:dark]`} />
                  <select name="duration" defaultValue={session.minutes} aria-label={tx("Süre")} className={`${inputCls} px-2.5`}>
                    {[30, 45, 60, 75, 90].map((m) => (
                      <option key={m} value={m}>{m} {tx("dk")}</option>
                    ))}
                  </select>
                </div>
                <ErrorBox text={moveState?.error} />
                <Conflicts list={moveState?.conflicts} pending={movePending} label={tx("Çakışmaya rağmen taşı")} />
                <div className="flex gap-3">
                  <button type="submit" disabled={movePending} className={`${primaryBtn} h-10`}>
                    {movePending && <Loader2 size={16} className="animate-spin" />} {tx("Taşı")}
                  </button>
                  <button type="button" onClick={() => setMoving(false)} className={`${secondaryBtn} h-10`}>{tx("Vazgeç")}</button>
                </div>
              </form>
            )}
          </div>
        )}

        <ErrorBox text={error} />

        <div className="flex justify-between border-t border-line pt-4 text-sm">
          <Link href={`/pt/${session.pkgId}`} className="font-medium text-ash hover:text-chalk">{tx("Paketin tamamını gör")}</Link>
          <Link href={`/uyeler/${session.memberId}`} className="font-medium text-ash hover:text-chalk">{tx("Üye sayfası")}</Link>
        </div>
      </div>
    </Modal>
  );
}

/* =========================================================
   Paketi düzenle
   ========================================================= */

export function PackageEditDialog({ pkg, coaches, onClose }: { pkg: PtPackage; coaches: Coach[]; onClose: () => void }) {
  const tx = useT();
  const [state, action, pending] = useCloseOnOk(updatePtPackage, onClose);
  const minTotal = pkg.done + pkg.noShow + pkg.planned;
  return (
    <Modal open onClose={onClose} title={tx("Paketi düzenle")} description={pkg.member}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={pkg.id} />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="pe_total">{tx("Toplam ders")}</Label>
            <input id="pe_total" name="total_lessons" type="number" min={Math.max(1, minTotal)} max={100} defaultValue={pkg.total} required className={inputCls} />
            {minTotal > 0 && <p className="mt-1 text-xs text-ash">{tx("En az")} {minTotal} {tx("(yapılan ve planlı dersler)")}</p>}
          </div>
          <div>
            <Label htmlFor="pe_exp">{tx("Son kullanma")}</Label>
            <input id="pe_exp" name="expires_on" type="date" defaultValue={pkg.expiresOn} className={`${inputCls} [color-scheme:dark]`} />
          </div>
          <div>
            <Label htmlFor="pe_coach">{tx("Antrenör")}</Label>
            <select id="pe_coach" name="coach_id" defaultValue={pkg.coachId} className={inputCls}>
              <option value="">{tx("Seçilmedi")}</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="pe_min">{tx("Ders süresi")}</Label>
            <select id="pe_min" name="lesson_minutes" defaultValue={pkg.lessonMinutes} className={inputCls}>
              {[30, 45, 60, 75, 90].map((m) => (
                <option key={m} value={m}>{m} {tx("dakika")}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <Label htmlFor="pe_note">{tx("Hedef ya da not")}</Label>
          <input id="pe_note" name="note" defaultValue={pkg.note} className={inputCls} />
        </div>
        <p className="text-xs text-ash">{tx("Fiyat değiştirilemez; ödeme kaydı Aidatlar’da durur.")}</p>
        <ErrorBox text={state?.error} />
        <Buttons onClose={onClose} pending={pending} label={tx("Kaydet")} />
      </form>
    </Modal>
  );
}

/* =========================================================
   Fiyat listesi kalemi
   ========================================================= */

export function TemplateDialog({ tpl, onClose }: { tpl: PtTemplate | null; onClose: () => void }) {
  const tx = useT();
  const [state, action, pending] = useCloseOnOk(saveTemplate, onClose);
  return (
    <Modal open onClose={onClose} title={tpl ? tx("Fiyatı düzenle") : tx("Fiyat listesine ekle")} description={tx("Değişiklik sadece yeni satışlara yansır.")}>
      <form action={action} className="space-y-4">
        {tpl && <input type="hidden" name="id" value={tpl.id} />}
        <div>
          <Label htmlFor="tp_name">{tx("Ad")}</Label>
          <input id="tp_name" name="name" defaultValue={tpl?.name} required autoFocus placeholder={tx("Örn. 10 ders")} className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="tp_lessons">{tx("Ders sayısı")}</Label>
            <input id="tp_lessons" name="lessons" type="number" min={1} max={100} defaultValue={tpl?.lessons ?? 10} required className={inputCls} />
          </div>
          <div>
            <Label htmlFor="tp_price">{tx("Fiyat (₺)")}</Label>
            <input id="tp_price" name="price" inputMode="decimal" defaultValue={tpl?.price} required placeholder="5500" className={inputCls} />
          </div>
          <div>
            <Label htmlFor="tp_valid">{tx("Kullanım süresi (gün)")}</Label>
            <input id="tp_valid" name="validity_days" type="number" min={1} max={730} defaultValue={tpl?.validityDays ?? 90} required className={inputCls} />
          </div>
          <div>
            <Label htmlFor="tp_min">{tx("Ders süresi")}</Label>
            <select id="tp_min" name="lesson_minutes" defaultValue={tpl?.lessonMinutes ?? 60} className={inputCls}>
              {[30, 45, 60, 75, 90].map((m) => (
                <option key={m} value={m}>{m} {tx("dakika")}</option>
              ))}
            </select>
          </div>
        </div>
        <ErrorBox text={state?.error} />
        <Buttons onClose={onClose} pending={pending} label={tx("Kaydet")} />
      </form>
    </Modal>
  );
}
