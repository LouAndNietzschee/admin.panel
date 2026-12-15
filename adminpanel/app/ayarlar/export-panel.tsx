"use client";

import { useMemo, useState } from "react";
import { Download, Users, Wallet } from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";
import { filterLabels, match, type Filter, type MemberRow } from "@/app/uyeler/members-view";
import type { DuesRow } from "@/lib/dues-rows";

type DuesList = "overdue" | "due" | "paid";

const duesLabels: Record<DuesList, string> = {
  overdue: "Geciken aidatlar",
  due: "Vadesi gelenler (ay seçin)",
  paid: "Tahsil edilenler (ay seçin)",
};

const monthName = (ym: string) =>
  new Intl.DateTimeFormat(loc(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

const shiftMonth = (ym: string, n: number) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};

const selectCls =
  "h-10 w-full rounded-lg border border-line bg-ink px-3 text-sm text-chalk outline-none focus:border-focus sm:w-64";
const btnCls =
  "flex h-10 items-center justify-center gap-2 rounded-lg border border-btn-line bg-btn px-4 text-sm font-semibold text-strong hover:bg-btn-hover disabled:opacity-50";

export default function ExportPanel({ today, members, dues }: { today: string; members: MemberRow[]; dues: DuesRow[] }) {
  const tx = useT();
  const [filter, setFilter] = useState<Filter>("all");
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [list, setList] = useState<DuesList>("overdue");

  const memberRows = members.filter(match[filter]).sort((a, b) => a.name.localeCompare(b.name, "tr"));

  const statusText = (m: MemberRow) =>
    m.frozen ? tx("Dondurulmuş") : m.status === "none" ? tx("Paket yok") : m.status === "expired" ? tx("Süresi dolmuş") : m.status === "ending" ? tx("Bitiyor") : tx("Aktif");

  // Seçilebilir aylar: bu ay ve önceki 11 ay
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(thisMonth, -i));

  // Aidat listeleri Aidatlar sayfasıyla aynı kuralla
  const duesRows = useMemo(() => {
    const inMonth = (r: DuesRow) => r.entries.filter((e) => e.date.startsWith(month));
    if (list === "overdue") return dues.filter((r) => !r.paid && r.due < today).sort((a, b) => (a.due < b.due ? -1 : 1));
    if (list === "due") return dues.filter((r) => r.due.startsWith(month)).sort((a, b) => (a.due < b.due ? -1 : 1));
    const last = (r: DuesRow) => inMonth(r).at(-1)?.date ?? "";
    return dues.filter((r) => inMonth(r).length > 0).sort((a, b) => (last(a) < last(b) ? 1 : -1));
  }, [dues, list, month, today]);

  const downloadMembers = () =>
    downloadCsv(
      `matwork-uyeler-${today}.csv`,
      [tx("Ad soyad"), tx("Telefon"), tx("E-posta"), tx("Paket"), tx("Bitiş"), tx("Durum"), tx("Gecikmiş borç (₺)")],
      memberRows.map((m) => [m.name, m.phone, m.email, m.plan, m.endDate, statusText(m), m.overdueAmount])
    );

  const downloadDues = () => {
    const label: Record<DuesList, string> = { overdue: "gecikmis", due: "vadesi-gelen", paid: "tahsil-edilen" };
    downloadCsv(
      list === "overdue" ? `matwork-aidatlar-${today}-gecikmis.csv` : `matwork-aidatlar-${month}-${label[list]}.csv`,
      [tx("Üye"), tx("Paket"), tx("Vade"), tx("Tutar (₺)"), tx("Alınan (₺)"), tx("Kalan (₺)"), tx("Durum")],
      duesRows.map((r) => [
        r.name,
        r.plan,
        r.due,
        r.amount,
        r.collected,
        r.remaining,
        r.paid ? tx("Ödendi") : r.due < today ? tx("Gecikmiş") : tx("Bekliyor"),
      ])
    );
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-ash">{tx("Listeleri Excel'de açılabilen CSV dosyası olarak indirin.")}</p>
      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-ink/40">
        {/* Üye listesi */}
        <section className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-ash">
              <Users size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold">{tx("Üye listesi")}</h3>
              <p className="mt-0.5 text-sm text-ash">{tx("Ad, telefon, e-posta, paket, bitiş tarihi, durum ve gecikmiş borç.")}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <select aria-label={tx("Üyeler")} value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className={selectCls}>
              {(Object.keys(filterLabels) as Filter[]).map((f) => (
                <option key={f} value={f}>
                  {tx(filterLabels[f])} ({members.filter(match[f]).length})
                </option>
              ))}
            </select>
            <button onClick={downloadMembers} disabled={memberRows.length === 0} className={btnCls}>
              <Download size={16} /> {tx("{0} üyeyi indir", memberRows.length)}
            </button>
          </div>
        </section>

        {/* Aidatlar */}
        <section className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-ash">
              <Wallet size={18} />
            </span>
            <div className="min-w-0">
              <h3 className="font-semibold">{tx("Aidatlar")}</h3>
              <p className="mt-0.5 text-sm text-ash">{tx("Üye, paket, vade, tutar, alınan, kalan ve durum.")}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row">
              <select aria-label={tx("Liste")} value={list} onChange={(e) => setList(e.target.value as DuesList)} className={selectCls}>
                {(Object.keys(duesLabels) as DuesList[]).map((l) => (
                  <option key={l} value={l}>
                    {tx(duesLabels[l])}
                  </option>
                ))}
              </select>
              {list !== "overdue" && (
                <select aria-label={tx("Ay")} value={month} onChange={(e) => setMonth(e.target.value)} className={`${selectCls} sm:w-48`}>
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {monthName(m)}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button onClick={downloadDues} disabled={duesRows.length === 0} className={btnCls}>
              <Download size={16} /> {tx("{0} kaydı indir", duesRows.length)}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
