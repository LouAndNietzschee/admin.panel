"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2, RotateCcw, Wallet } from "lucide-react";
import Modal, { primaryBtn, secondaryBtn } from "@/components/modal";
import { collectPayment, undoPayment, type ActionState } from "./actions";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type Tab = "overdue" | "due" | "paid";

type Row = {
  id: string;
  memberId: string;
  name: string;
  plan: string;
  amount: number;
  due: string;
  paid: boolean;
  paidDate: string;
  method: string;
  collected: number; // alınan toplam (kısmi dahil)
  remaining: number; // kalan borç
  entries: { amount: number; date: string; method: string }[];
};

export type DuesData = {
  today: string;
  month: string; // YYYY-MM
  thisMonth: string;
  tab: Tab;
  rows: Row[];
  income: { month: string; total: number }[];
};

/* ---------- Yardımcılar ---------- */

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

const fmtDate = (ymd: string) =>
  new Intl.DateTimeFormat(loc(), { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

const monthName = (ym: string, opts: Intl.DateTimeFormatOptions = { month: "long", year: "numeric" }) =>
  new Intl.DateTimeFormat(loc(), { ...opts, timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

const methodLabel: Record<string, string> = { nakit: "Nakit", kart: "Kart", havale: "Havale" };

const sum = (rows: Row[]) => rows.reduce((t, r) => t + r.amount, 0);
const sumLeft = (rows: Row[]) => rows.reduce((t, r) => t + r.remaining, 0);
const inMonth = (r: Row, m: string) => r.entries.filter((e) => e.date.startsWith(m));
const monthAmount = (r: Row, m: string) => inMonth(r, m).reduce((t, e) => t + e.amount, 0);

/* ---------- Sayfa ---------- */

export default function DuesView({ data }: { data: DuesData }) {
  const tx = useT();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(data.tab);
  const [payFor, setPayFor] = useState<Row | null>(null);
  const [undoFor, setUndoFor] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [busy, startTransition] = useTransition();

  const { month, today, rows } = data;
  const isCurrent = month === data.thisMonth;

  const overdue = rows.filter((r) => !r.paid && r.due < today).sort((a, b) => (a.due < b.due ? -1 : 1));
  const dueThisMonth = rows.filter((r) => r.due.startsWith(month)).sort((a, b) => (a.due < b.due ? -1 : 1));
  // Bu ay tahsilat yapılan aidatlar (kısmi ödemeler dahil), son tahsilata göre
  const lastIn = (r: Row) => inMonth(r, month).at(-1)?.date ?? "";
  const paidThisMonth = rows.filter((r) => inMonth(r, month).length > 0).sort((a, b) => (lastIn(a) < lastIn(b) ? 1 : -1));
  const collectedThisMonth = paidThisMonth.reduce((t, r) => t + monthAmount(r, month), 0);
  const waiting = dueThisMonth.filter((r) => !r.paid && r.due >= today);

  const byMethod = Object.keys(methodLabel)
    .map((m) => ({
      m,
      total: paidThisMonth.reduce((t, r) => t + inMonth(r, month).filter((e) => e.method === m).reduce((u, e) => u + e.amount, 0), 0),
    }))
    .filter((x) => x.total > 0);

  const dueTotal = sum(dueThisMonth);
  const dueCollected = dueThisMonth.reduce((t, r) => t + r.collected, 0);

  const lists: Record<Tab, Row[]> = { overdue, due: dueThisMonth, paid: paidThisMonth };
  const shown = lists[tab];

  const maxIncome = Math.max(1, ...data.income.map((i) => i.total));

  const onUndo = (r: Row) => {
    setUndoFor(null);
    setError("");
    startTransition(async () => {
      const res = await undoPayment(r.id);
      if (res?.error) setError(res.error);
      router.refresh();
    });
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      {/* Başlık ve ay seçimi */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Aidatlar")}</h1>
          <p className="mt-1 capitalize text-ash">{monthName(month)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/aidatlar?ay=${shiftMonth(month, -1)}`}
            className="grid h-10 w-10 place-items-center rounded-lg border border-line text-ash hover:text-chalk"
            aria-label={tx("Önceki ay")}
          >
            <ChevronLeft size={18} />
          </Link>
          {!isCurrent && (
            <Link href="/aidatlar" className="flex h-10 items-center rounded-lg border border-line px-3.5 text-sm font-medium hover:bg-coal">
              {tx("Bu ay")}
            </Link>
          )}
          <Link
            href={`/aidatlar?ay=${shiftMonth(month, 1)}`}
            className="grid h-10 w-10 place-items-center rounded-lg border border-line text-ash hover:text-chalk"
            aria-label={tx("Sonraki ay")}
          >
            <ChevronRight size={18} />
          </Link>
        </div>
      </div>

      {/* Özet + 6 aylık tahsilat */}
      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        <section className="grid grid-cols-2 overflow-hidden rounded-2xl border border-line bg-coal lg:col-span-3">
          <div className="p-5 sm:p-6">
            <p className="text-sm text-ash">{tx("Tahsil edilen")}</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{tl(collectedThisMonth)}</p>
            <p className="mt-1 text-xs text-ash">
              {byMethod.length ? byMethod.map((x) => `${tx(methodLabel[x.m])} ${tl(x.total)}`).join(", ") : tx("Bu ay ödeme alınmadı")}
            </p>
          </div>
          <div className="border-l border-line p-5 sm:p-6">
            <p className="text-sm text-ash">{tx("Bu ay vadesi gelen")}</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{tl(dueTotal)}</p>
            <p className="mt-1 text-xs text-ash">
              {dueTotal ? tx("{0} alındı, {1} aidat açık", tl(dueCollected), dueThisMonth.filter((r) => !r.paid).length) : tx("Bu ay vadeli aidat yok")}
            </p>
          </div>
          <div className="border-t border-line p-5 sm:p-6">
            <p className="text-sm text-ash">{tx("Bekleyen")}</p>
            <p className="mt-2 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl">{tl(sumLeft(waiting))}</p>
            <p className="mt-1 text-xs text-ash">{waiting.length} {tx("aidat, vadesi henüz gelmedi")}</p>
          </div>
          <div className="border-l border-t border-line p-5 sm:p-6">
            <p className="text-sm text-ash">{tx("Gecikmiş (toplam)")}</p>
            <p className={`mt-2 font-display text-3xl font-bold tracking-tight tabular-nums sm:text-4xl ${overdue.length ? "text-blaze" : ""}`}>
              {tl(sumLeft(overdue))}
            </p>
            <p className="mt-1 text-xs text-ash">{overdue.length ? tx("{0} üyede", new Set(overdue.map((r) => r.memberId)).size) : tx("Geciken ödeme yok")}</p>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-coal p-5 sm:p-6 lg:col-span-2" aria-label={tx("Son 6 ayın tahsilatı")}>
          <h2 className="font-display text-2xl font-semibold tracking-tight">{tx("Son 6 ay")}</h2>
          <div className="mt-5 flex h-40 items-end gap-3">
            {data.income.map((i) => {
              const sel = i.month === month;
              return (
                <Link
                  key={i.month}
                  href={`/aidatlar?ay=${i.month}`}
                  className="group flex h-full flex-1 flex-col justify-end"
                  title={`${monthName(i.month)}: ${tl(i.total)}`}
                >
                  <span className={`mb-1 text-center text-[11px] tabular-nums ${sel ? "text-chalk" : "text-ash opacity-0 group-hover:opacity-100"}`}>
                    {i.total ? `${Math.round(i.total / 1000)}k` : ""}
                  </span>
                  <span
                    className={`block rounded-t-md ${sel ? "bg-blaze" : "bg-iron group-hover:bg-ash/40"}`}
                    style={{ height: `${Math.max(2, (i.total / maxIncome) * 100)}%` }}
                  />
                </Link>
              );
            })}
          </div>
          <div className="mt-2 flex gap-3 border-t border-line pt-2">
            {data.income.map((i) => (
              <span key={i.month} className={`flex-1 text-center text-xs capitalize ${i.month === month ? "font-semibold text-chalk" : "text-ash"}`}>
                {monthName(i.month, { month: "short" })}
              </span>
            ))}
          </div>
        </section>
      </div>

      {/* Sekmeler */}
      <div className="mt-8 flex gap-2 overflow-x-auto pb-1" role="tablist">
        {(
          [
            ["overdue", tx("Gecikmiş"), overdue.length],
            ["due", tx("Bu ay vadesi gelen"), dueThisMonth.length],
            ["paid", tx("Tahsil edilenler"), paidThisMonth.length],
          ] as const
        ).map(([t, label, count]) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium ${
              tab === t ? "border-blaze/60 bg-blaze-dim" : "border-line text-ash hover:text-chalk"
            }`}
          >
            {label}
            <span className={`tabular-nums ${tab === t ? "text-blaze" : "text-ash/70"}`}>{count}</span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm">{error}</p>
      )}

      {/* Liste */}
      <section className="mt-4 overflow-hidden rounded-2xl border border-line bg-coal">
        {shown.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Wallet size={28} className="mx-auto text-ash" />
            <p className="mt-3 font-medium">
              {tab === "overdue" ? tx("Geciken ödeme yok") : tab === "due" ? tx("Bu ay vadesi gelen aidat yok") : tx("Bu ay henüz ödeme alınmadı")}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((r) => {
              const late = !r.paid && r.due < today ? daysBetween(r.due, today) : 0;
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 sm:px-6">
                  <div className="min-w-0 flex-1">
                    <Link href={`/uyeler/${r.memberId}`} className="block truncate font-medium hover:text-chalk">
                      {r.name}
                    </Link>
                    <p className="text-xs text-ash">
                      {r.plan ? tx("{0} paketi, ", r.plan) : ""}{tx("vade")} {fmtDate(r.due)}
                    </p>
                  </div>
                  <div className="text-right">
                    {tab === "paid" ? (
                      <>
                        <p className="font-semibold tabular-nums">{tl(monthAmount(r, month))}</p>
                        <p className="text-xs text-ash">
                          {(() => {
                            const last = inMonth(r, month).at(-1)!;
                            return tx("{0} ödendi{1}", fmtDate(last.date), last.method ? `, ${tx(methodLabel[last.method] ?? last.method)}` : "");
                          })()}
                          {!r.paid && ` · ${tx("{0} kaldı", tl(r.remaining))}`}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold tabular-nums">{tl(r.paid ? r.amount : r.remaining)}</p>
                        <p className={`text-xs ${late ? "text-blaze" : "text-ash"}`}>
                          {r.paid
                            ? tx("{0} ödendi{1}", fmtDate(r.paidDate), r.method ? `, ${tx(methodLabel[r.method] ?? r.method)}` : "")
                            : [r.collected > 0 ? tx("{0} / {1} alındı", tl(r.collected), tl(r.amount)) : "", late ? tx("{0} gün gecikti", late) : r.collected > 0 ? "" : tx("Bekliyor")]
                                .filter(Boolean)
                                .join(" · ")}
                        </p>
                      </>
                    )}
                  </div>
                  {r.collected > 0 && (r.paid || tab === "paid") ? (
                    <button
                      onClick={() => setUndoFor(r)}
                      disabled={busy}
                      className="grid h-9 w-9 place-items-center rounded-lg border border-line text-ash hover:text-chalk"
                      aria-label={tx("{0} ödemesini geri al", r.name)}
                      title={tx("Ödemeyi geri al")}
                    >
                      <RotateCcw size={15} />
                    </button>
                  ) : (
                    <button
                      onClick={() => setPayFor(r)}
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

      {payFor && <PayDialog row={payFor} onClose={() => setPayFor(null)} />}

      <Modal open={!!undoFor} onClose={() => setUndoFor(null)} title={tx("Ödeme geri alınsın mı?")}>
        {undoFor && (
          <>
            <p className="text-sm text-ash">
              <span className="text-chalk">{undoFor.name}</span>: {tx("son alınan {0} tutarındaki tahsilat silinir, kalan borç buna göre artar. Yanlış girilen ödemeler için kullanın.", tl(undoFor.entries.at(-1)?.amount ?? 0))}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => setUndoFor(null)} className={secondaryBtn}>{tx("Vazgeç")}</button>
              <button onClick={() => onUndo(undoFor)} className={primaryBtn}>{tx("Geri al")}</button>
            </div>
          </>
        )}
      </Modal>
    </main>
  );
}

function PayDialog({ row, onClose }: { row: Row; onClose: () => void }) {
  const tx = useT();
  const router = useRouter();
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await collectPayment(prev, fd);
    if (res?.ok) {
      onClose();
      router.refresh();
      return undefined;
    }
    return res;
  }, undefined);

  return (
    <Modal open onClose={onClose} title={tx("Ödeme al")}>
      <form action={action} className="space-y-5">
        <input type="hidden" name="payment_id" value={row.id} />
        <div className="rounded-lg border border-line bg-ink/60 p-4">
          <p className="text-sm text-ash">
            {row.name}, {row.plan ? tx("{0} paketi, ", row.plan) : ""}{tx("vade")} {fmtDate(row.due)}
          </p>
          <p className="mt-1 font-display text-4xl font-bold tabular-nums">{tl(row.remaining)}</p>
          {row.collected > 0 && (
            <p className="mt-1 text-xs text-ash">{tx("Toplam {0}, şimdiye kadar {1} alındı", tl(row.amount), tl(row.collected))}</p>
          )}
        </div>
        <div>
          <label htmlFor="pay_amount" className="mb-1.5 block text-sm font-medium">{tx("Alınan tutar (₺)")}</label>
          <input
            id="pay_amount"
            name="amount"
            inputMode="decimal"
            defaultValue={String(row.remaining).replace(".", ",")}
            className="h-11 w-full rounded-lg border border-line bg-ink px-3.5 tabular-nums focus:border-focus focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-ash">{tx("Kalandan az girerseniz kalan tutar açık bakiye olarak kalır.")}</p>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">{tx("Ödeme yöntemi")}</p>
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
        </div>
        {state?.error && (
          <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm">{state.error}</p>
        )}
        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn}>{tx("Vazgeç")}</button>
          <button type="submit" disabled={pending} className={primaryBtn}>
            {pending && <Loader2 size={17} className="animate-spin" />} {tx("Ödemeyi kaydet")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
