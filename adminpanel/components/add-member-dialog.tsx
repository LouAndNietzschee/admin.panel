"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addMember, type AddMemberState } from "@/app/uyeler/actions";
import { loc } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

type Pkg = { id: string; name: string; price_try: number; duration_days: number };

const todayIstanbul = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

const tl = (n: number) => `₺${Number(n).toLocaleString(loc())}`;

const inputCls =
  "h-11 w-full rounded-lg border border-line bg-ink px-3.5 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none";

export default function AddMemberDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [packages, setPackages] = useState<Pkg[] | null>(null);
  const [paidNow, setPaidNow] = useState(true);
  const [pkgId, setPkgId] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const firstField = useRef<HTMLInputElement>(null);

  const [state, action, pending] = useActionState<AddMemberState, FormData>(addMember, undefined);

  // Açılınca paketleri getir
  useEffect(() => {
    if (!open || packages) return;
    createClient()
      .from("packages")
      .select("id, name, price_try, duration_days")
      .eq("active", true)
      .order("price_try")
      .then(({ data }) => setPackages(data ?? []));
  }, [open, packages]);

  // Açılınca ilk alana odaklan, Esc ile kapat
  useEffect(() => {
    if (!open) return;
    firstField.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Başarılı olunca sayfayı yenile ve formu sıfırla
  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      formRef.current?.reset();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPkgId("");
      firstField.current?.focus();
    }
  }, [state, router]);

  if (!open) return null;

  return (
    <div className="backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-member-title"
        onClick={(e) => e.stopPropagation()}
        className="dialog-enter max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-coal p-6 sm:max-w-lg sm:rounded-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-member-title" className="font-display text-3xl font-bold tracking-tight">
              {tx("Yeni üye")}
            </h2>
            <p className="mt-1 text-sm text-ash">{tx("Paket seçersen üyelik ve ilk aidat kaydı da oluşur.")}</p>
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-ash hover:text-chalk" aria-label={tx("Kapat")}>
            <X size={20} />
          </button>
        </div>

        {state?.ok && (
          <p role="status" className="mt-5 rounded-lg border border-line bg-iron px-3.5 py-2.5 text-sm">
            <span className="font-semibold">{state.name}</span> {tx("eklendi. İstersen bir üye daha ekleyebilirsin.")}
          </p>
        )}

        <form ref={formRef} action={action} className="mt-6 space-y-4">
          <div>
            <label htmlFor="full_name" className="mb-1.5 block text-sm font-medium">{tx("Ad soyad")}</label>
            <input ref={firstField} id="full_name" name="full_name" required autoComplete="off" className={inputCls} placeholder={tx("Örn. Mert Yılmaz")} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">{tx("Telefon")}</label>
              <input id="phone" name="phone" type="tel" required inputMode="tel" className={inputCls} placeholder="05xx xxx xx xx" />
            </div>
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
                {tx("E-posta")} <span className="font-normal text-ash">{tx("(isteğe bağlı)")}</span>
              </label>
              <input id="email" name="email" type="email" className={inputCls} placeholder="ornek@mail.com" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="package_id" className="mb-1.5 block text-sm font-medium">{tx("Paket")}</label>
              <select id="package_id" name="package_id" className={inputCls} value={pkgId} onChange={(e) => setPkgId(e.target.value)}>
                <option value="">{tx("Paket seçme")}</option>
                {packages?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}, {tl(p.price_try)} / {p.duration_days} {tx("gün")}
                  </option>
                ))}
              </select>
              {packages && packages.length === 0 && (
                <p className="mt-1.5 text-xs text-ash">{tx("Henüz paket yok. Üyeyi paketsiz ekleyebilirsin.")}</p>
              )}
            </div>
            <div>
              <label htmlFor="start_date" className="mb-1.5 block text-sm font-medium">{tx("Başlangıç")}</label>
              <input id="start_date" name="start_date" type="date" required defaultValue={todayIstanbul()} className={`${inputCls} [color-scheme:dark]`} />
            </div>
          </div>

          {pkgId && (
          <div className="rounded-lg border border-line bg-ink/60 p-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                name="paid_now"
                checked={paidNow}
                onChange={(e) => setPaidNow(e.target.checked)}
                className="h-4 w-4 accent-[#ff6b1a]"
              />
              {tx("İlk aidatı şimdi aldım")}
            </label>
            {paidNow && (
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={tx("Ödeme yöntemi")}>
                {[
                  ["nakit", tx("Nakit")],
                  ["kart", tx("Kart")],
                  ["havale", tx("Havale")],
                ].map(([v, l], i) => (
                  <label key={v} className="cursor-pointer">
                    <input type="radio" name="method" value={v} defaultChecked={i === 0} className="peer sr-only" />
                    <span className="block rounded-md border border-line px-3 py-1.5 text-sm text-ash peer-checked:border-blaze peer-checked:text-chalk peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blaze">
                      {l}
                    </span>
                  </label>
                ))}
              </div>
            )}
            {!paidNow && <p className="mt-2 text-xs text-ash">{tx("Aidat ödenmedi olarak kaydedilir, vadesi geçince gecikmiş listesine düşer.")}</p>}
          </div>
          )}

          {state?.error && (
            <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">
              {state.error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="h-11 rounded-lg border border-line px-5 text-sm font-semibold hover:bg-iron">
              {tx("Vazgeç")}
            </button>
            <button
              type="submit"
              disabled={pending}
              className="flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337] disabled:opacity-60"
            >
              {pending && <Loader2 size={17} className="animate-spin" />}
              {tx("Üyeyi kaydet")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
