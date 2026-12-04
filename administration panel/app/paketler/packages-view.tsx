"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CirclePlay, Loader2, Package, Pencil, Plus, Users } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import { deletePackage, savePackage, setPackageActive, type ActionState } from "./actions";
import { useT } from "@/lib/i18n/client";
import type { Tx } from "@/lib/i18n";
import { loc } from "@/lib/i18n";

export type PackageRow = {
  id: string;
  name: string;
  price: number;
  days: number;
  videos: boolean;
  active: boolean;
  activeMembers: number;
  used: boolean;
};

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

// Süre etiketi (tx: çeviri fonksiyonu)
const durationLabel = (d: number, tx: Tx) =>
  d === 365 ? tx("1 yıl") : d % 30 === 0 ? tx("{0} ay", d / 30) : tx("{0} gün", d);

export default function PackagesView({ packages, canEdit }: { packages: PackageRow[]; canEdit: boolean }) {
  const tx = useT();
  const router = useRouter();
  const [editing, setEditing] = useState<PackageRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<PackageRow | null>(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const onSale = packages.filter((p) => p.active);
  const offSale = packages.filter((p) => !p.active);

  const run = (id: string, fn: () => Promise<ActionState>) => {
    setError("");
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      if (res?.error) setError(res.error);
      setBusyId(null);
      router.refresh();
    });
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Paketler")}</h1>
          <p className="mt-1 text-ash">{tx("Üyelik satarken seçilen paketler ve fiyatları.")}</p>
        </div>
        {canEdit && (
          <button onClick={() => setEditing("new")} className={`${primaryBtn} h-10`}>
            <Plus size={17} strokeWidth={2.5} /> {tx("Paket ekle")}
          </button>
        )}
      </div>

      {!canEdit && (
        <p className="mt-6 rounded-lg border border-line bg-coal px-4 py-3 text-sm text-ash">
          {tx("Paketleri görüntüleyebilirsin. Ekleme ve fiyat değiştirme yöneticiye açık.")}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-6 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      {packages.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <Package size={28} className="mx-auto text-ash" />
          <p className="mt-3 font-medium">{tx("Henüz paket yok")}</p>
          <p className="mt-1 text-sm text-ash">{tx("3 gün, 5 gün ya da Gold gibi ilk paketini ekleyerek başla.")}</p>
          {canEdit && (
            <button onClick={() => setEditing("new")} className={`${primaryBtn} mx-auto mt-5`}>
              <Plus size={17} /> {tx("Paket ekle")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {onSale.map((p) => (
              <PackageCard key={p.id} p={p} canEdit={canEdit} busy={busyId === p.id}
                onEdit={() => setEditing(p)}
                onToggle={() => run(p.id, () => setPackageActive(p.id, false))}
                onDelete={() => setDeleting(p)}
              />
            ))}
          </div>

          {offSale.length > 0 && (
            <>
              <h2 className="mt-12 font-display text-2xl font-semibold tracking-tight text-ash">{tx("Satışta olmayanlar")}</h2>
              <p className="mt-1 text-sm text-ash">{tx("Yeni üyelikte seçilemez. Mevcut üyelikler etkilenmez.")}</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {offSale.map((p) => (
                  <PackageCard key={p.id} p={p} canEdit={canEdit} busy={busyId === p.id}
                    onEdit={() => setEditing(p)}
                    onToggle={() => run(p.id, () => setPackageActive(p.id, true))}
                    onDelete={() => setDeleting(p)}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {deleting && (
        <Modal open onClose={() => setDeleting(null)} title={deleting.used ? tx("Bu paket silinemez") : tx("Paket silinsin mi?")}>
          {deleting.used ? (
            <>
              <p className="text-sm text-ash">
                <span className="text-chalk">{deleting.name}</span> {tx("ile açılmış üyelik kayıtları var. Paketi silersen bu üyeliklerin geçmişi bozulur. Bunun yerine satıştan kaldırabilirsin: yeni üyelikte seçilemez, mevcut üyeler etkilenmez.")}
              </p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setDeleting(null)} className={secondaryBtn}>{tx("Kapat")}</button>
                {deleting.active && (
                  <button
                    onClick={() => {
                      const p = deleting;
                      setDeleting(null);
                      run(p.id, () => setPackageActive(p.id, false));
                    }}
                    className={primaryBtn}
                  >
                    {tx("Satıştan kaldır")}
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-ash">
                <span className="text-chalk">{deleting.name}</span> {tx("paketi kalıcı olarak silinecek. Bu paketle hiç üyelik açılmadığı için başka bir kayıt etkilenmez.")}
              </p>
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button onClick={() => setDeleting(null)} className={secondaryBtn}>{tx("Vazgeç")}</button>
                <button
                  onClick={() => {
                    const p = deleting;
                    setDeleting(null);
                    run(p.id, () => deletePackage(p.id));
                  }}
                  className={primaryBtn}
                >
                  {tx("Paketi sil")}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}

      {editing && (
        <PackageDialog
          key={editing === "new" ? "new" : editing.id}
          pkg={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}

function PackageCard({
  p,
  canEdit,
  busy,
  onEdit,
  onToggle,
  onDelete,
}: {
  p: PackageRow;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
  onDelete?: () => void;
}) {
  const tx = useT();
  return (
    <article className={`flex flex-col rounded-2xl border border-line bg-coal p-6 ${p.active ? "" : "opacity-70"}`}>
      <h3 className="font-display text-2xl font-semibold tracking-tight">{p.name}</h3>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="font-display text-5xl font-bold tracking-tight tabular-nums">{tl(p.price)}</span>
        <span className="text-ash">/ {durationLabel(p.days, tx)}</span>
      </p>

      <ul className="mt-5 space-y-2 text-sm">
        <li className="flex items-center gap-2.5">
          <Users size={16} className="text-ash" />
          {p.activeMembers ? tx("{0} aktif üye bu pakette", p.activeMembers) : tx("Şu an bu pakette aktif üye yok")}
        </li>
        <li className={`flex items-center gap-2.5 ${p.videos ? "" : "text-ash"}`}>
          <CirclePlay size={16} className={p.videos ? "text-blaze" : "text-ash"} />
          {p.videos ? tx("Video kütüphanesi dahil") : tx("Video kütüphanesi dahil değil")}
        </li>
      </ul>

      {canEdit && (
        <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
          <button onClick={onEdit} className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium hover:bg-iron">
            <Pencil size={14} /> {tx("Düzenle")}
          </button>
          <button
            onClick={onToggle}
            disabled={busy}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ash hover:text-chalk disabled:opacity-60"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {p.active ? tx("Satıştan kaldır") : tx("Satışa aç")}
          </button>
          {onDelete && (
            <button onClick={onDelete} disabled={busy} className="ml-auto h-9 px-2 text-sm font-medium text-ash hover:text-chalk">
              {tx("Sil")}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function PackageDialog({ pkg, onClose }: { pkg: PackageRow | null; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const presetDays = [30, 90, 180, 365];
  const [daysMode, setDaysMode] = useState(pkg && !presetDays.includes(pkg.days) ? "custom" : String(pkg?.days ?? 30));

  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await savePackage(prev, fd);
    if (res?.ok) {
      onClose();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);

  return (
    <Modal
      open
      onClose={onClose}
      title={pkg ? tx("Paketi düzenle") : tx("Yeni paket")}
      description={pkg ? tx("Fiyat değişikliği sadece yeni satışlara yansır.") : undefined}
    >
      <form action={action} className="space-y-4">
        {pkg && <input type="hidden" name="id" value={pkg.id} />}
        <div>
          <label htmlFor="p_name" className="mb-1.5 block text-sm font-medium">{tx("Paket adı")}</label>
          <input id="p_name" name="name" defaultValue={pkg?.name} required autoFocus placeholder={tx("Örn. Haftada 5 gün")} className={inputCls} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="p_price" className="mb-1.5 block text-sm font-medium">{tx("Fiyat (₺)")}</label>
            <input
              id="p_price"
              name="price"
              inputMode="decimal"
              defaultValue={pkg?.price}
              required
              placeholder="1500"
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="p_days" className="mb-1.5 block text-sm font-medium">{tx("Süre")}</label>
            <select id="p_days" value={daysMode} onChange={(e) => setDaysMode(e.target.value)} className={inputCls}>
              <option value="30">{tx("1 ay")}</option>
              <option value="90">{tx("3 ay")}</option>
              <option value="180">{tx("6 ay")}</option>
              <option value="365">{tx("1 yıl")}</option>
              <option value="custom">{tx("Gün olarak yaz")}</option>
            </select>
          </div>
        </div>

        {daysMode === "custom" ? (
          <div>
            <label htmlFor="p_custom" className="mb-1.5 block text-sm font-medium">{tx("Kaç gün?")}</label>
            <input id="p_custom" name="duration_days" type="number" min={1} max={730} defaultValue={pkg?.days ?? 30} required className={inputCls} />
          </div>
        ) : (
          <input type="hidden" name="duration_days" value={daysMode} />
        )}

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-ink/60 p-4">
          <input type="checkbox" name="includes_videos" defaultChecked={pkg?.videos ?? false} className="mt-0.5 h-4 w-4 accent-[#ff6b1a]" />
          <span>
            <span className="block text-sm font-medium">{tx("Video kütüphanesi dahil")}</span>
            <span className="mt-0.5 block text-xs text-ash">{tx("Bu paketteki üyeler ücretli eğitim videolarını izleyebilir.")}</span>
          </span>
        </label>

        {state?.error && (
          <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{state.error}</p>
        )}

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {pkg ? tx("Kaydet") : tx("Paketi ekle")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
