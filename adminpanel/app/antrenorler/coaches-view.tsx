"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Dumbbell, Loader2, MessageCircle, Pencil, Phone, Plus, UserCog, Wallet } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import { addCoach, removeCoach, updateCoach, type ActionState } from "./actions";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type CoachRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  branch: string;
  ptRate: number | null;
  isAdmin: boolean;
  isMe: boolean;
  hasAccount: boolean;
  classesThisWeek: number;
  activePt: number;
};

const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : p;
};

const waLink = (p: string) => {
  let d = p.replace(/\D/g, "");
  if (d.startsWith("0")) d = `9${d}`;
  else if (d.length === 10) d = `90${d}`;
  return `https://wa.me/${d}`;
};

export default function CoachesView({ coaches, canEdit }: { coaches: CoachRow[]; canEdit: boolean }) {
  const tx = useT();
  const router = useRouter();
  const [editing, setEditing] = useState<CoachRow | "new" | null>(null);
  const [removing, setRemoving] = useState<CoachRow | null>(null);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  const onRemove = (c: CoachRow) => {
    setError("");
    startTransition(async () => {
      const res = await removeCoach(c.id);
      if (res?.error) setError(res.error);
      setRemoving(null);
      router.refresh();
    });
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Antrenörler")}</h1>
          <p className="mt-1 text-ash">{tx("Ders veren ekip. Grup derslerinde ve özel derslerde seçilirler.")}</p>
        </div>
        {canEdit && (
          <button onClick={() => setEditing("new")} className={`${primaryBtn} h-10`}>
            <Plus size={17} strokeWidth={2.5} /> {tx("Antrenör ekle")}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-4 py-3 text-sm">{error}</p>
      )}

      {coaches.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <UserCog size={28} className="mx-auto text-ash" />
          <p className="mt-3 font-medium">{tx("Henüz antrenör yok")}</p>
          <p className="mt-1 text-sm text-ash">{tx("Ekibindeki antrenörleri ekle, grup derslerine ve özel derslere atayabilirsin.")}</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {coaches.map((c) => (
            <article key={c.id} className="flex flex-col rounded-2xl border border-line bg-coal p-6">
              <div className="flex items-start gap-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-iron font-display text-xl font-bold text-ash">
                  {c.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-2xl font-semibold leading-tight">{c.name}</h2>
                  <p className="truncate text-sm text-ash">{c.branch || (c.isAdmin ? tx("Yönetici") : tx("Branş girilmedi"))}</p>
                </div>
              </div>

              <ul className="mt-5 space-y-2 text-sm">
                <li className="flex items-center gap-2.5">
                  <CalendarDays size={16} className="text-ash" />
                  {c.classesThisWeek ? tx("Bu hafta {0} ders", c.classesThisWeek) : tx("Bu hafta dersi yok")}
                </li>
                <li className="flex items-center gap-2.5">
                  <Dumbbell size={16} className="text-ash" />
                  {c.activePt ? tx("{0} özel ders öğrencisi", c.activePt) : tx("Özel ders öğrencisi yok")}
                </li>
                <li className={`flex items-center gap-2.5 ${c.ptRate === null ? "text-ash" : ""}`}>
                  <Wallet size={16} className="text-ash" />
                  {c.ptRate === null ? tx("Özel ders başı ücret girilmedi") : tx("Özel ders başı ₺{0} hakediş", c.ptRate.toLocaleString(loc()))}
                </li>
              </ul>

              <p className="mt-4 text-xs text-ash">
                {c.isAdmin
                  ? tx("Yönetici, panelde her şeye erişebilir.")
                  : c.hasAccount
                  ? tx("Panele giriş yapabiliyor, yoklama alabilir.")
                  : c.email
                  ? tx("{0} ile hesap açınca panele girebilir.", c.email)
                  : tx("Panele giriş için e-posta eklenmedi.")}
              </p>

              {c.phone && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a href={`tel:${c.phone}`} className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line text-sm font-medium hover:bg-iron">
                    <Phone size={14} /> {fmtPhone(c.phone)}
                  </a>
                  <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line text-sm font-medium hover:bg-iron">
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                </div>
              )}

              {canEdit && (
                <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
                  <button onClick={() => setEditing(c)} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-iron">
                    <Pencil size={14} /> {tx("Düzenle")}
                  </button>
                  {!c.isAdmin && (
                    <button onClick={() => setRemoving(c)} className="ml-auto h-9 px-2 text-sm font-medium text-ash hover:text-chalk">
                      {tx("Ekipten çıkar")}
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {editing && (
        <CoachDialog key={editing === "new" ? "new" : editing.id} coach={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}

      <Modal open={!!removing} onClose={() => setRemoving(null)} title={tx("Ekipten çıkarılsın mı?")}>
        {removing && (
          <>
            <p className="text-sm text-ash">
              <span className="text-chalk">{removing.name}</span> {tx("antrenör listesinden çıkar ve panele antrenör olarak giremez. Verdiği grup derslerinin ve özel derslerin kaydı silinmez, sadece antrenör alanları boş kalır.")}
            </p>
            {(removing.classesThisWeek > 0 || removing.activePt > 0) && (
              <p className="mt-3 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">
                {tx("Bu antrenörün")} {removing.classesThisWeek ? tx("bu hafta {0} dersi", removing.classesThisWeek) : ""}
                {removing.classesThisWeek && removing.activePt ? tx(" ve ") : ""}
                {removing.activePt ? tx("{0} özel ders öğrencisi", removing.activePt) : ""} {tx("var. Çıkardıktan sonra bunlara yeni antrenör atamayı unutma.")}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => setRemoving(null)} className={secondaryBtn}>{tx("Vazgeç")}</button>
              <button onClick={() => onRemove(removing)} disabled={busy} className={primaryBtn}>
                {busy && <Loader2 size={17} className="animate-spin" />} {tx("Ekipten çıkar")}
              </button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}

function CoachDialog({ coach, onClose }: { coach: CoachRow | null; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await (coach ? updateCoach : addCoach)(prev, fd);
    if (res?.ok) {
      onClose();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);

  return (
    <Modal open onClose={onClose} title={coach ? tx("Antrenörü düzenle") : tx("Yeni antrenör")}>
      <form action={action} className="space-y-4">
        {coach && <input type="hidden" name="id" value={coach.id} />}
        <div>
          <label htmlFor="co_name" className="mb-1.5 block text-sm font-medium">{tx("Ad soyad")}</label>
          <input id="co_name" name="full_name" defaultValue={coach?.name} required autoFocus className={inputCls} placeholder={tx("Örn. Emre Kılıç")} />
        </div>
        <div>
          <label htmlFor="co_branch" className="mb-1.5 block text-sm font-medium">{tx("Branş")}</label>
          <input id="co_branch" name="notes" defaultValue={coach?.branch} className={inputCls} placeholder={tx("Örn. BJJ, Güreş")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co_phone" className="mb-1.5 block text-sm font-medium">{tx("Telefon")}</label>
            <input id="co_phone" name="phone" type="tel" defaultValue={coach?.phone} className={inputCls} placeholder="05xx xxx xx xx" />
          </div>
          <div>
            <label htmlFor="co_email" className="mb-1.5 block text-sm font-medium">{tx("E-posta")}</label>
            <input id="co_email" name="email" type="email" defaultValue={coach?.email} className={inputCls} placeholder="ornek@mail.com" />
          </div>
        </div>
        <div>
          <label htmlFor="co_rate" className="mb-1.5 block text-sm font-medium">
            {tx("Özel ders başı hakediş (₺)")} <span className="font-normal text-ash">{tx("(isteğe bağlı)")}</span>
          </label>
          <input id="co_rate" name="pt_rate" inputMode="decimal" defaultValue={coach?.ptRate ?? ""} className={inputCls} placeholder={tx("Örn. 300")} />
          <p className="mt-1 text-xs text-ash">{tx("Özel dersler sayfasındaki aylık antrenör raporunda hakediş bununla hesaplanır.")}</p>
        </div>
        <p className="rounded-lg border border-line bg-ink/60 px-3.5 py-2.5 text-xs text-ash">
          {tx("Antrenör bu e-postayla siteye kayıt olursa hesabı otomatik bağlanır ve panele antrenör olarak girip yoklama alabilir. Paketleri ve fiyatları değiştiremez.")}
        </p>
        {state?.error && (
          <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{state.error}</p>
        )}
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {coach ? tx("Kaydet") : tx("Antrenörü ekle")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
