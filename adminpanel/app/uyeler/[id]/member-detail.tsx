"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, Dumbbell, Loader2, MessageCircle, Pencil, Phone, RefreshCw, Activity, Trash2, Snowflake } from "lucide-react";
import Modal, { inputCls, primaryBtn, secondaryBtn } from "@/components/modal";
import { deleteMember, endFreeze, freezeMembership, markPaid, renewMembership, updateMember, type ActionState } from "./actions";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type MemberDetailData = {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  hasAccount: boolean;
  joined: string;
  today: string;
  renewStart: string;
  current: {
    id: string;
    plan: string;
    start: string;
    end: string;
    daysLeft: number;
    freeze: { id: string; start: string; end: string; days: number } | null;
  } | null;
  history: { id: string; plan: string; start: string; end: string }[];
  payments: { id: string; amount: number; collected: number; remaining: number; due: string; paid: boolean; paidAt: string; method: string; plan: string }[];
  attendance30: number;
  pt: { total: number; left: number }[];
  packages: { id: string; name: string; price: number; days: number }[];
};

/* ---------- Yardımcılar ---------- */

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

const fmtDate = (ymd: string, withYear = true) =>
  ymd
    ? new Intl.DateTimeFormat(loc(), {
        day: "numeric",
        month: "short",
        ...(withYear ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }).format(new Date(`${ymd}T00:00:00Z`))
    : "";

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

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

const methodLabel: Record<string, string> = { nakit: "Nakit", kart: "Kart", havale: "Havale" };

function MethodPicker() {
  const tx = useT();
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tx("Ödeme yöntemi")}>
      {Object.entries(methodLabel).map(([v, l], i) => (
        <label key={v} className="cursor-pointer">
          <input type="radio" name="method" value={v} defaultChecked={i === 0} className="peer sr-only" />
          <span className="block rounded-md border border-line px-3 py-1.5 text-sm text-ash peer-checked:border-blaze peer-checked:text-chalk peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-blaze">
            {l}
          </span>
        </label>
      ))}
    </div>
  );
}

function ErrorBox({ state }: { state: ActionState }) {
  return state?.error ? (
    <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm">
      {state.error}
    </p>
  ) : null;
}

// Sunucu işlemi başarılı olunca pencereyi kapatıp sayfayı yenileyen sarmalayıcı
function useModalAction(
  fn: (prev: ActionState, fd: FormData) => Promise<ActionState>,
  onDone: () => void
) {
  const router = useRouter();
  return useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await fn(prev, fd);
    if (res?.ok) {
      onDone();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);
}

/* ---------- Sayfa ---------- */

export default function MemberDetail({ data, canDelete }: { data: MemberDetailData; canDelete: boolean }) {
  const tx = useT();
  const [editOpen, setEditOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [payFor, setPayFor] = useState<MemberDetailData["payments"][number] | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeError, setFreezeError] = useState("");
  const [freezeBusy, startFreeze] = useTransition();
  const router = useRouter();

  const { current } = data;
  const unpaid = data.payments.filter((p) => !p.paid);
  const overdueTotal = unpaid.filter((p) => p.due < data.today).reduce((t, p) => t + p.remaining, 0);
  const initials = data.name.split(" ").map((p) => p[0]).slice(0, 2).join("");

  // Üyelik ilerleme çubuğu
  const totalDays = current ? Math.max(1, daysBetween(current.start, current.end)) : 1;
  const usedPct = current ? Math.min(100, Math.max(0, ((totalDays - current.daysLeft) / totalDays) * 100)) : 0;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <Link href="/uyeler" className="inline-flex items-center gap-1 text-sm font-medium text-ash hover:text-chalk">
        <ChevronLeft size={16} /> {tx("Üyeler")}
      </Link>

      {/* ---------- Başlık ---------- */}
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-iron font-display text-2xl font-bold text-ash">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{data.name}</h1>
          <p className="mt-1 text-sm text-ash">
            {tx("Salona başlangıç: {0}", fmtDate(data.joined))}{data.hasAccount ? tx(", uygulama hesabı var") : ""}
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <button onClick={() => setEditOpen(true)} className={`${secondaryBtn} flex flex-1 items-center justify-center gap-2 sm:flex-none`}>
            <Pencil size={16} /> {tx("Düzenle")}
          </button>
          <button onClick={() => setRenewOpen(true)} className={`${primaryBtn} flex-1 sm:flex-none`}>
            <RefreshCw size={16} /> {tx("Üyeliği yenile")}
          </button>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-3">
        {/* ---------- Sol: üyelik + ödemeler ---------- */}
        <div className="space-y-6 lg:col-span-2">
          {/* Üyelik */}
          <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Üyelik")}</h2>
              {current && current.daysLeft >= 0 && !current.freeze && (
                <button onClick={() => setFreezeOpen(true)} className={`${secondaryBtn} flex items-center gap-2`}>
                  <Snowflake size={16} /> {tx("Dondur")}
                </button>
              )}
            </div>

            {current?.freeze && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-ink/60 px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <Snowflake size={18} className="mt-0.5 shrink-0 text-ash" />
                  <div>
                    <p className="font-medium">
                      {current.freeze.start > data.today
                        ? tx("{0} tarihinde dondurulacak", fmtDate(current.freeze.start, false))
                        : tx("Dondurulmuş")}
                    </p>
                    <p className="text-sm text-ash">
                      {tx("{0} – {1} arası. Bitiş tarihi {2} gün uzatıldı.", fmtDate(current.freeze.start, false), fmtDate(current.freeze.end, false), current.freeze.days)}
                    </p>
                  </div>
                </div>
                <button
                  disabled={freezeBusy}
                  onClick={() =>
                    startFreeze(async () => {
                      setFreezeError("");
                      const res = await endFreeze(current.freeze!.id, data.id);
                      if (res?.error) setFreezeError(res.error);
                      router.refresh();
                    })
                  }
                  className={secondaryBtn}
                >
                  {freezeBusy && <Loader2 size={16} className="animate-spin" />}
                  {current.freeze.start > data.today ? tx("Dondurmayı iptal et") : tx("Dondurmayı bitir")}
                </button>
              </div>
            )}
            {freezeError && (
              <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm">{freezeError}</p>
            )}

            {current ? (
              <>
                <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p
                      className={`font-display text-5xl font-bold tracking-tight ${
                        current.daysLeft < 0 ? "text-ash" : current.daysLeft <= 7 ? "text-blaze" : ""
                      }`}
                    >
                      {current.daysLeft < 0
                        ? tx("Süresi doldu")
                        : current.daysLeft === 0
                        ? tx("Bugün bitiyor")
                        : tx("{0} gün kaldı", current.daysLeft)}
                    </p>
                    <p className="mt-1 text-sm text-ash">
                      {current.plan} {tx("paketi,")} {fmtDate(current.start, false)} {tx("ile")} {fmtDate(current.end)} {tx("arası")}
                    </p>
                  </div>
                  {current.daysLeft < 0 && (
                    <p className="text-sm text-ash">{Math.abs(current.daysLeft)} {tx("gün önce bitti")}</p>
                  )}
                </div>
                <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-iron" aria-hidden>
                  <div
                    className={`h-full rounded-full ${current.daysLeft <= 7 ? "bg-blaze" : "bg-chalk/70"}`}
                    style={{ width: `${usedPct}%` }}
                  />
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-xl border border-dashed border-line px-6 py-8 text-center">
                <p className="font-medium">{tx("Aktif üyeliği yok")}</p>
                <p className="mt-1 text-sm text-ash">{tx("Paket tanımlayarak üyeliğini başlatabilirsin.")}</p>
                <button onClick={() => setRenewOpen(true)} className={`${primaryBtn} mx-auto mt-4`}>
                  {tx("Üyelik başlat")}
                </button>
              </div>
            )}
          </section>

          {/* Ödemeler */}
          <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Ödemeler")}</h2>
              {overdueTotal > 0 && (
                <p className="text-sm font-semibold text-blaze">{tl(overdueTotal)} {tx("gecikmiş")}</p>
              )}
            </div>

            {data.payments.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-ash">
                {tx("Henüz ödeme kaydı yok.")}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {data.payments.map((p) => {
                  const late = !p.paid && p.due < data.today ? daysBetween(p.due, data.today) : 0;
                  return (
                    <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{p.plan ? tx("{0} paketi", p.plan) : tx("Aidat")}</p>
                        <p className="text-xs text-ash">{tx("Vade")} {fmtDate(p.due)}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tabular-nums">{tl(p.paid ? p.amount : p.remaining)}</p>
                        <p className={`text-xs ${late ? "text-blaze" : "text-ash"}`}>
                          {p.paid
                            ? tx("{0} ödendi{1}", fmtDate(p.paidAt, false), p.method ? `, ${tx(methodLabel[p.method] ?? p.method)}` : "")
                            : [p.collected > 0 ? tx("{0} / {1} alındı", tl(p.collected), tl(p.amount)) : "", late ? tx("{0} gün gecikti", late) : p.collected > 0 ? "" : tx("Bekliyor")]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                      </div>
                      {!p.paid && (
                        <button
                          onClick={() => setPayFor(p)}
                          className="h-9 rounded-lg border border-btn-line bg-btn px-3.5 text-sm font-semibold text-strong hover:bg-btn-hover"
                        >
                          {tx("Ödeme al")}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- Sağ: iletişim, aktivite, notlar ---------- */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("İletişim")}</h2>
            <p className="mt-4 text-lg tabular-nums">{fmtPhone(data.phone)}</p>
            {data.email && <p className="mt-0.5 truncate text-sm text-ash">{data.email}</p>}
            {data.phone && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <a href={`tel:${data.phone}`} className={`${secondaryBtn} flex items-center justify-center gap-2`}>
                  <Phone size={16} /> {tx("Ara")}
                </a>
                <a
                  href={waLink(data.phone)}
                  target="_blank"
                  rel="noreferrer"
                  className={`${secondaryBtn} flex items-center justify-center gap-2`}
                >
                  <MessageCircle size={16} /> WhatsApp
                </a>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Aktivite")}</h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex items-center gap-3">
                <Activity size={17} className="text-ash" />
                <span>
                  {tx("Son 30 günde")} <span className="font-semibold">{data.attendance30}</span> {tx("antrenman")}
                </span>
              </li>
              {data.pt.map((x, i) => (
                <li key={i} className="flex items-center gap-3">
                  <Dumbbell size={17} className="text-ash" />
                  <span>
                    {tx("Özel ders paketinde")} <span className={`font-semibold ${x.left <= 2 ? "text-blaze" : ""}`}>{x.left}</span> /{" "}
                    {x.total} {tx("ders kaldı")}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Notlar")}</h2>
              <button onClick={() => setEditOpen(true)} className="text-sm font-medium text-ash hover:text-chalk">
                {tx("Düzenle")}
              </button>
            </div>
            <p className={`mt-3 whitespace-pre-line text-sm ${data.notes ? "" : "text-ash"}`}>
              {data.notes || tx("Sakatlık, hedef ya da özel durum gibi notlar burada durur.")}
            </p>
          </section>

          {data.history.length > 0 && (
            <section className="rounded-2xl border border-line bg-coal p-5 sm:p-7">
              <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Geçmiş üyelikler")}</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {data.history.map((h) => (
                  <li key={h.id} className="flex justify-between py-2.5">
                    <span>{h.plan}</span>
                    <span className="text-ash">
                      {fmtDate(h.start, false)} – {fmtDate(h.end)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {canDelete && (
        <div className="mt-10 flex justify-end border-t border-line pt-6">
          <button
            onClick={() => setDeleteOpen(true)}
            className="flex items-center gap-1.5 text-sm font-medium text-ash hover:text-chalk"
          >
            <Trash2 size={15} /> {tx("Üyeyi sil")}
          </button>
        </div>
      )}

      <EditDialog data={data} open={editOpen} onClose={() => setEditOpen(false)} />
      {deleteOpen && <DeleteDialog data={data} onClose={() => setDeleteOpen(false)} />}
      <RenewDialog data={data} open={renewOpen} onClose={() => setRenewOpen(false)} />
      <PayDialog memberId={data.id} payment={payFor} onClose={() => setPayFor(null)} />
      {freezeOpen && current && <FreezeDialog data={data} onClose={() => setFreezeOpen(false)} />}
    </main>
  );
}

/* ---------- Pencereler ---------- */

function EditDialog({ data, open, onClose }: { data: MemberDetailData; open: boolean; onClose: () => void }) {
  const tx = useT();
  const [state, action, pending] = useModalAction(updateMember, onClose);
  return (
    <Modal open={open} onClose={onClose} title={tx("Bilgileri düzenle")}>
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={data.id} />
        <div>
          <label htmlFor="e_name" className="mb-1.5 block text-sm font-medium">{tx("Ad soyad")}</label>
          <input id="e_name" name="full_name" defaultValue={data.name} required className={inputCls} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="e_phone" className="mb-1.5 block text-sm font-medium">{tx("Telefon")}</label>
            <input id="e_phone" name="phone" type="tel" defaultValue={data.phone} required className={inputCls} />
          </div>
          <div>
            <label htmlFor="e_email" className="mb-1.5 block text-sm font-medium">{tx("E-posta")}</label>
            <input id="e_email" name="email" type="email" defaultValue={data.email} className={inputCls} />
          </div>
        </div>
        <div className="sm:w-1/2 sm:pr-2">
          <label htmlFor="e_joined" className="mb-1.5 block text-sm font-medium">{tx("Salona başlangıç")}</label>
          <input id="e_joined" name="joined_on" type="date" defaultValue={data.joined} max={data.today} required className={inputCls} />
        </div>
        <div>
          <label htmlFor="e_notes" className="mb-1.5 block text-sm font-medium">{tx("Notlar")}</label>
          <textarea
            id="e_notes"
            name="notes"
            rows={4}
            defaultValue={data.notes}
            placeholder={tx("Örn. sol omuz sakatlığı, yarışma hedefi")}
            className="w-full rounded-lg border border-line bg-ink px-3.5 py-2.5 placeholder:text-ash/60 focus:border-focus focus:outline-none"
          />
        </div>
        <ErrorBox state={state} />
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {tx("Kaydet")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function RenewDialog({ data, open, onClose }: { data: MemberDetailData; open: boolean; onClose: () => void }) {
  const tx = useT();
  const [state, action, pending] = useModalAction(renewMembership, onClose);
  const [paidNow, setPaidNow] = useState(true);
  const [pkgId, setPkgId] = useState("");
  const [start, setStart] = useState(data.renewStart);
  const pkg = data.packages.find((p) => p.id === pkgId);

  const endDate = pkg
    ? (() => {
        const d = new Date(`${start}T00:00:00Z`);
        d.setUTCDate(d.getUTCDate() + pkg.days);
        return d.toISOString().slice(0, 10);
      })()
    : "";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={data.current ? tx("Üyeliği yenile") : tx("Üyelik başlat")}
      description={tx("Yeni dönem için üyelik ve aidat kaydı oluşur.")}
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="member_id" value={data.id} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="r_pkg" className="mb-1.5 block text-sm font-medium">{tx("Paket")}</label>
            <select id="r_pkg" name="package_id" value={pkgId} onChange={(e) => setPkgId(e.target.value)} className={inputCls}>
              <option value="">{tx("Paket seç")}</option>
              {data.packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}, {tl(p.price)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="r_start" className="mb-1.5 block text-sm font-medium">{tx("Başlangıç")}</label>
            <input
              id="r_start"
              name="start_date"
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              required
              className={`${inputCls} [color-scheme:dark]`}
            />
          </div>
        </div>

        {pkg && (
          <p className="text-sm text-ash">
            {tx("Üyelik {0} tarihine kadar geçerli olacak.", fmtDate(endDate))} {tx("Tutar")}{" "}
            <span className="font-semibold text-chalk">{tl(pkg.price)}</span>.
          </p>
        )}

        {pkg && (
          <div className="rounded-lg border border-line bg-ink/60 p-4">
            <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
              <input
                type="checkbox"
                name="paid_now"
                checked={paidNow}
                onChange={(e) => setPaidNow(e.target.checked)}
                className="h-4 w-4 accent-blaze"
              />
              {tx("Ödemeyi şimdi aldım")}
            </label>
            {paidNow && (
              <div className="mt-3">
                <MethodPicker />
              </div>
            )}
          </div>
        )}

        <ErrorBox state={state} />
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending || !pkg} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />}
            {data.current ? tx("Üyeliği yenile") : tx("Üyelik başlat")}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PayDialog({
  memberId,
  payment,
  onClose,
}: {
  memberId: string;
  payment: MemberDetailData["payments"][number] | null;
  onClose: () => void;
}) {
  const tx = useT();
  const [state, action, pending] = useModalAction(markPaid, onClose);
  return (
    <Modal open={!!payment} onClose={onClose} title={tx("Ödeme al")}>
      {payment && (
        <form action={action} className="space-y-5">
          <input type="hidden" name="payment_id" value={payment.id} />
          <input type="hidden" name="member_id" value={memberId} />
          <div className="rounded-lg border border-line bg-ink/60 p-4">
            <p className="text-sm text-ash">{payment.plan ? tx("{0} paketi", payment.plan) : tx("Aidat")}{tx(", vade")} {fmtDate(payment.due)}</p>
            <p className="mt-1 font-display text-4xl font-bold tabular-nums">{tl(payment.remaining)}</p>
            {payment.collected > 0 && (
              <p className="mt-1 text-xs text-ash">{tx("Toplam {0}, şimdiye kadar {1} alındı", tl(payment.amount), tl(payment.collected))}</p>
            )}
          </div>
          <div>
            <label htmlFor="md_amount" className="mb-1.5 block text-sm font-medium">{tx("Alınan tutar (₺)")}</label>
            <input id="md_amount" name="amount" inputMode="decimal" defaultValue={String(payment.remaining).replace(".", ",")} className={inputCls} />
            <p className="mt-1.5 text-xs text-ash">{tx("Kalandan az girerseniz kalan tutar açık bakiye olarak kalır.")}</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">{tx("Ödeme yöntemi")}</p>
            <MethodPicker />
          </div>
          <ErrorBox state={state} />
          <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
            <button type="submit" disabled={pending} className={primaryBtn}>
              {pending && <Loader2 size={17} className="animate-spin" />} {tx("Ödemeyi kaydet")}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function DeleteDialog({ data, onClose }: { data: MemberDetailData; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const firstName = data.name.split(" ")[0];
  const matches = typed.trim().toLocaleLowerCase("tr-TR") === firstName.toLocaleLowerCase("tr-TR");
  const paidTotal = data.payments.reduce((t, p) => t + p.collected, 0);

  const onDelete = async () => {
    setBusy(true);
    const res = await deleteMember(data.id);
    if (res?.error) {
      setError(res.error);
      setBusy(false);
      return;
    }
    router.push("/uyeler");
    router.refresh();
  };

  return (
    <Modal open onClose={onClose} title={tx("Üye silinsin mi?")}>
      <div className="space-y-4 text-sm">
        <p className="text-ash">
          <span className="text-chalk">{data.name}</span> {tx("ile birlikte şunlar da kalıcı olarak silinir:")}
        </p>
        <ul className="list-disc space-y-1 pl-5 text-ash">
          <li>{data.history.length + (data.current ? 1 : 0)} {tx("üyelik kaydı")}</li>
          <li>
            {data.payments.length} {tx("ödeme kaydı")}
            {paidTotal > 0 && <>{tx(", toplam")} {tl(paidTotal)} {tx("tahsilat raporlardan düşer")}</>}
          </li>
          <li>{tx("Bütün yoklama geçmişi")}</li>
        </ul>
        <p className="rounded-lg border border-line bg-ink/60 px-3.5 py-2.5 text-ash">
          {tx("Üye sadece ayrıldıysa silmen gerekmez. Üyeliği bitince listede “Süresi dolmuş” olarak kalır ve geçmişi korunur.")}
        </p>
        <div>
          <label htmlFor="del_confirm" className="mb-1.5 block font-medium">
            {tx("Onaylamak için üyenin adını yaz:")} <span className="text-blaze">{firstName}</span>
          </label>
          <input id="del_confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className={inputCls} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5">{error}</p>
        )}
      </div>
      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
        <button onClick={onDelete} disabled={!matches || busy} className={primaryBtn}>
          {busy && <Loader2 size={17} className="animate-spin" />} {tx("Kalıcı olarak sil")}
        </button>
      </div>
    </Modal>
  );
}

/* ---------- Dondurma ---------- */

const addDaysYmd = (ymd: string, n: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function FreezeDialog({ data, onClose }: { data: MemberDetailData; onClose: () => void }) {
  const tx = useT();
  const current = data.current!;
  const [state, action, pending] = useModalAction(freezeMembership, onClose);
  const [start, setStart] = useState(data.today < current.start ? current.start : data.today);
  const [end, setEnd] = useState(addDaysYmd(start, 13));
  const days = start && end && end >= start ? daysBetween(start, end) + 1 : 0;

  return (
    <Modal open onClose={onClose} title={tx("Üyeliği dondur")}>
      <form action={action} className="space-y-5">
        <input type="hidden" name="membership_id" value={current.id} />
        <input type="hidden" name="member_id" value={data.id} />
        <p className="text-sm text-ash">{tx("Dondurulan gün kadar üyeliğin bitiş tarihi ileri kayar. Üye erken dönerse yalnızca kullanılan gün eklenir.")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="fz_start" className="mb-1.5 block text-sm font-medium">{tx("Başlangıç")}</label>
            <input id="fz_start" name="start" type="date" required value={start} min={current.start} max={current.end}
              onChange={(e) => setStart(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
          </div>
          <div>
            <label htmlFor="fz_end" className="mb-1.5 block text-sm font-medium">{tx("Son gün")}</label>
            <input id="fz_end" name="end" type="date" required value={end} min={start}
              onChange={(e) => setEnd(e.target.value)} className={`${inputCls} [color-scheme:dark]`} />
          </div>
        </div>
        <div className="rounded-lg border border-line bg-ink/60 p-4 text-sm">
          {days > 0 ? (
            <p>
              {tx("{0} gün dondurulur. Üyelik bitişi {1} yerine {2} olur.", days, fmtDate(current.end), fmtDate(addDaysYmd(current.end, days)))}
            </p>
          ) : (
            <p className="text-ash">{tx("Tarihleri seçin.")}</p>
          )}
        </div>
        <ErrorBox state={state} />
        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending || days === 0} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {tx("Dondur")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
