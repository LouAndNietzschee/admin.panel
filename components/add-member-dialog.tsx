"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Info, Loader2, Phone, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { addMember, type AddMemberState } from "@/app/uyeler/actions";
import { loc } from "@/lib/i18n";
import { useT } from "@/lib/i18n/client";

type Pkg = { id: string; name: string; price_try: number; duration_days: number };

const todayIstanbul = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

const tl = (n: number) => `₺${Number(n).toLocaleString(loc())}`;

const fmtDate = (iso: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(loc(), { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(y, m - 1, d),
  );
};

const addDays = (iso: string, days: number) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
};

const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase("tr-TR"))
    .join("");

const inputCls =
  "h-12 w-full rounded-xl border border-line bg-ink px-4 text-[15px] placeholder:text-ash/60 focus:border-focus focus:outline-none";

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="relative sm:pl-11">
      <span className="absolute left-0 top-0 hidden h-7 w-7 items-center justify-center rounded-full border border-line bg-ink text-xs sm:flex font-semibold tabular-nums text-ash">
        {n}
      </span>
      <h3 className="text-base font-semibold leading-7">{title}</h3>
      {hint && <p className="text-sm text-ash">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function AddMemberDialog({
  open,
  onClose,
  initialPackages,
}: {
  open: boolean;
  onClose: () => void;
  initialPackages?: Pkg[];
}) {
  const tx = useT();
  const router = useRouter();
  const [packages, setPackages] = useState<Pkg[] | null>(initialPackages ?? null);
  const [paidNow, setPaidNow] = useState(true);
  const [method, setMethod] = useState("nakit");
  const [pkgId, setPkgId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [startDate, setStartDate] = useState(todayIstanbul());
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
      /* eslint-disable react-hooks/set-state-in-effect */
      setPkgId("");
      setName("");
      setPhone("");
      setStartDate(todayIstanbul());
      setPaidNow(true);
      setMethod("nakit");
      /* eslint-enable react-hooks/set-state-in-effect */
      firstField.current?.focus();
    }
  }, [state, router]);

  if (!open) return null;

  const pkg = packages?.find((p) => p.id === pkgId);
  const endDate = pkg ? addDays(startDate, pkg.duration_days) : "";
  const methodLabel: Record<string, string> = { nakit: tx("Nakit"), kart: tx("Kart"), havale: tx("Havale") };

  return (
    <div
      className="backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-member-title"
        onClick={(e) => e.stopPropagation()}
        className="dialog-enter flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-coal shadow-2xl sm:max-w-5xl sm:rounded-3xl"
      >
        {/* Başlık */}
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5 sm:px-8 sm:py-6">
          <div className="flex items-center gap-4">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-ink text-blaze sm:flex">
              <UserPlus size={22} strokeWidth={1.7} />
            </span>
            <div>
              <h2 id="add-member-title" className="font-display text-3xl font-bold tracking-tight sm:text-[2.1rem]">
                {tx("Yeni üye kaydı")}
              </h2>
              <p className="mt-0.5 text-sm text-ash">
                {tx("Kayıt tarihi")}: {fmtDate(todayIstanbul())}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-ash hover:bg-iron hover:text-chalk" aria-label={tx("Kapat")}>
            <X size={20} />
          </button>
        </header>

        <form ref={formRef} action={action} className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[1fr_340px]">
            {/* Sol: form */}
            <div className="space-y-9 px-6 py-7 sm:px-8">
              {state?.ok && (
                <p role="status" className="flex items-center gap-2.5 rounded-xl border border-line bg-iron px-4 py-3 text-sm">
                  <Check size={16} className="text-blaze" />
                  <span>
                    <span className="font-semibold">{state.name}</span> {tx("eklendi. İstersen bir üye daha ekleyebilirsin.")}
                  </span>
                </p>
              )}

              <Step n={1} title={tx("Kişi bilgileri")}>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="full_name" className="mb-1.5 block text-sm font-medium">{tx("Ad soyad")}</label>
                    <input
                      ref={firstField}
                      id="full_name"
                      name="full_name"
                      required
                      autoComplete="off"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputCls}
                      placeholder={tx("Örn. Mert Yılmaz")}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">{tx("Telefon")}</label>
                      <input
                        id="phone"
                        name="phone"
                        type="tel"
                        required
                        inputMode="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={inputCls}
                        placeholder="05xx xxx xx xx"
                      />
                    </div>
                    <div>
                      <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
                        {tx("E-posta")} <span className="font-normal text-ash">{tx("(isteğe bağlı)")}</span>
                      </label>
                      <input id="email" name="email" type="email" className={inputCls} placeholder="ornek@mail.com" />
                    </div>
                  </div>
                </div>
              </Step>

              <Step n={2} title={tx("Üyelik")} hint={tx("Paket seçersen üyelik ve ilk aidat kaydı da oluşur.")}>
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-3" role="radiogroup" aria-label={tx("Paket")}>
                  {[{ id: "", name: tx("Paketsiz"), price_try: -1, duration_days: 0 }, ...(packages ?? [])].map((p) => {
                    const on = pkgId === p.id;
                    return (
                      <label key={p.id || "none"} className="cursor-pointer">
                        <input
                          type="radio"
                          name="package_id"
                          value={p.id}
                          checked={on}
                          onChange={() => setPkgId(p.id)}
                          className="peer sr-only"
                        />
                        <span
                          className={`flex h-full flex-col rounded-xl border px-4 py-3.5 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blaze ${
                            on ? "border-blaze/70 bg-blaze-dim" : "border-line bg-ink hover:border-hover-line"
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{p.name}</span>
                            <span
                              className={`flex h-4.5 w-4.5 items-center justify-center rounded-full border ${
                                on ? "border-blaze bg-blaze text-ink" : "border-line"
                              }`}
                            >
                              {on && <Check size={11} strokeWidth={3} />}
                            </span>
                          </span>
                          <span className="mt-1 text-sm text-ash">
                            {p.price_try < 0 ? tx("Sadece kişi kaydı") : `${tl(p.price_try)} · ${p.duration_days} ${tx("gün")}`}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {packages && packages.length === 0 && (
                  <p className="mt-2 text-xs text-ash">{tx("Henüz paket yok. Üyeyi paketsiz ekleyebilirsin.")}</p>
                )}

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="start_date" className="mb-1.5 block text-sm font-medium">{tx("Başlangıç")}</label>
                    <input
                      id="start_date"
                      name="start_date"
                      type="date"
                      required
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={`${inputCls} [color-scheme:dark]`}
                    />
                  </div>
                  {pkg && (
                    <div>
                      <span className="mb-1.5 block text-sm font-medium">{tx("Bitiş")}</span>
                      <div className="flex h-12 items-center gap-2.5 rounded-xl border border-dashed border-line px-4 text-[15px] text-ash">
                        <CalendarDays size={16} />
                        {fmtDate(endDate)}
                      </div>
                    </div>
                  )}
                </div>
              </Step>

              {pkg && (
                <Step n={3} title={tx("İlk aidat")}>
                  {paidNow && <input type="hidden" name="paid_now" value="on" />}
                  <input type="hidden" name="method" value={method} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      [true, tx("Şimdi ödendi"), tx("Tahsilat bugün kaydedilir")],
                      [false, tx("Sonra ödenecek"), tx("Vadesi geçince gecikmiş listesine düşer")],
                    ].map(([v, t, h]) => {
                      const on = paidNow === v;
                      return (
                        <button
                          key={String(v)}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setPaidNow(v as boolean)}
                          className={`rounded-xl border px-4 py-3.5 text-left transition-colors ${
                            on ? "border-blaze/70 bg-blaze-dim" : "border-line bg-ink hover:border-hover-line"
                          }`}
                        >
                          <span className="block font-semibold">{t as string}</span>
                          <span className="mt-0.5 block text-sm text-ash">{h as string}</span>
                        </button>
                      );
                    })}
                  </div>
                  {paidNow && (
                    <div className="mt-4 inline-flex rounded-xl border border-line bg-ink p-1" role="radiogroup" aria-label={tx("Ödeme yöntemi")}>
                      {Object.entries(methodLabel).map(([v, l]) => (
                        <button
                          key={v}
                          type="button"
                          role="radio"
                          aria-checked={method === v}
                          onClick={() => setMethod(v)}
                          className={`h-9 rounded-lg px-4 text-sm font-medium transition-colors ${
                            method === v ? "bg-iron text-chalk" : "text-ash hover:text-chalk"
                          }`}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                  )}
                </Step>
              )}

              {state?.error && (
                <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm">
                  {state.error}
                </p>
              )}
            </div>

            {/* Sağ: canlı üye kartı */}
            <aside className="hidden border-l border-line bg-ink/50 px-7 py-7 lg:block">
              <p className="text-sm font-medium text-ash">{tx("Kayıt özeti")}</p>
              <div className="mt-4 rounded-2xl border border-line bg-coal p-5">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-line bg-iron font-display text-xl font-bold">
                    {initials(name) || <UserPlus size={20} className="text-ash" strokeWidth={1.7} />}
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-lg font-semibold ${name.trim() ? "" : "text-ash/60"}`}>
                      {name.trim() || tx("Ad soyad")}
                    </p>
                    <p className="flex items-center gap-1.5 text-sm text-ash">
                      <Phone size={13} />
                      {phone.trim() || "—"}
                    </p>
                  </div>
                </div>

                <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash">{tx("Paket")}</dt>
                    <dd className="text-right font-medium">{pkg ? pkg.name : tx("Paketsiz")}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ash">{tx("Başlangıç")}</dt>
                    <dd className="text-right font-medium">{fmtDate(startDate)}</dd>
                  </div>
                  {pkg && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-ash">{tx("Bitiş")}</dt>
                      <dd className="text-right font-medium">{fmtDate(endDate)}</dd>
                    </div>
                  )}
                </dl>

                {pkg && (
                  <div className="mt-5 rounded-xl border border-line bg-ink px-4 py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm text-ash">{tx("İlk aidat")}</span>
                      <span className="font-display text-2xl font-bold tabular-nums">{tl(pkg.price_try)}</span>
                    </div>
                    <p className={`mt-1 text-right text-sm font-medium ${paidNow ? "text-chalk" : "text-blaze"}`}>
                      {paidNow ? `${tx("Ödendi")} · ${methodLabel[method]}` : tx("Ödenmedi")}
                    </p>
                  </div>
                )}
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ash">
                <Info size={13} className="mt-0.5 shrink-0" />
                {tx("Kaydettikten sonra bilgileri üyenin sayfasından değiştirebilirsin.")}
              </p>
            </aside>
          </div>

          {/* Alt çubuk */}
          <footer className="flex flex-col gap-3 border-t border-line bg-coal px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <p className="hidden text-sm text-ash sm:block">
              {pkg ? `${pkg.name} · ${tl(pkg.price_try)}` : tx("Paket seçilmedi")}
            </p>
            <div className="grid grid-cols-[auto_1fr] gap-3 sm:flex">
              <button type="button" onClick={onClose} className="h-12 rounded-xl border border-line px-6 text-sm font-semibold hover:bg-iron">
                {tx("Vazgeç")}
              </button>
              <button
                type="submit"
                disabled={pending}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-btn-line bg-btn px-7 text-[15px] font-semibold text-strong hover:border-hover-line hover:bg-btn-hover disabled:opacity-60"
              >
                {pending ? <Loader2 size={17} className="animate-spin" /> : <Check size={17} />}
                {tx("Üyeyi kaydet")}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}
