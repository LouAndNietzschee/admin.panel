"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Search, UserPlus, UserRound } from "lucide-react";
import AddMemberDialog from "@/components/add-member-dialog";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

export type MemberRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  hasAccount: boolean;
  plan: string;
  endDate: string;
  daysLeft: number | null;
  status: "active" | "ending" | "expired" | "none";
  overdueAmount: number;
  frozen: boolean; // bugün dondurma süresi içinde
};

export type Filter = "all" | "active" | "ending" | "overdue" | "expired" | "frozen" | "none";

export const filterLabels: Record<Filter, string> = {
  all: "Tümü",
  active: "Aktif",
  ending: "7 gün içinde bitecek",
  overdue: "Geciken aidat",
  expired: "Süresi dolmuş",
  frozen: "Dondurulan",
  none: "Paketsiz",
};

export const match: Record<Filter, (m: MemberRow) => boolean> = {
  all: () => true,
  active: (m) => m.status === "active" || m.status === "ending",
  ending: (m) => m.status === "ending",
  overdue: (m) => m.overdueAmount > 0,
  expired: (m) => m.status === "expired",
  frozen: (m) => m.frozen,
  none: (m) => m.status === "none",
};

type Sort = "name" | "end" | "debt";

const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

const fmtDate = (ymd: string) =>
  ymd
    ? new Intl.DateTimeFormat(loc(), { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${ymd}T00:00:00Z`)
      )
    : "";

const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : p;
};

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toLocaleUpperCase("tr-TR");

// Türkçe büyük/küçük harf duyarsız arama
const norm = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/\s/g, "");

function StatusBadge({ m, small }: { m: MemberRow; small?: boolean }) {
  const tx = useT();
  const [label, cls] = m.frozen
    ? [tx("Dondurulmuş"), "bg-sky-500/15 text-sky-400"]
    : m.status === "none"
    ? [tx("Paket yok"), "bg-iron text-ash"]
    : m.status === "expired"
    ? [tx("Süresi dolmuş"), "bg-iron text-ash"]
    : m.status === "ending"
    ? [tx("Bitiyor"), "bg-blaze-dim text-blaze"]
    : [tx("Aktif"), "bg-emerald-500/15 text-emerald-500"];
  return (
    <span className={`inline-flex rounded-md font-semibold ${small ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-xs"} ${cls}`}>{label}</span>
  );
}

function DaysText({ m }: { m: MemberRow }) {
  const tx = useT();
  if (m.daysLeft === null) return null;
  if (m.daysLeft < 0) return <>{tx("{0} gün önce bitti", Math.abs(m.daysLeft))}</>;
  if (m.daysLeft === 0) return <>{tx("Bugün bitiyor")}</>;
  return <>{tx("{0} gün kaldı", m.daysLeft)}</>;
}

export default function MembersView({
  members,
  initialQuery,
  initialFilter,
}: {
  members: MemberRow[];
  initialQuery: string;
  initialFilter: Filter;
}) {
  const tx = useT();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [sort, setSort] = useState<Sort>("name");
  const [addOpen, setAddOpen] = useState(false);

  const counts = useMemo(
    () => Object.fromEntries((Object.keys(match) as Filter[]).map((f) => [f, members.filter(match[f]).length])) as Record<Filter, number>,
    [members]
  );

  const shown = useMemo(() => {
    const q = norm(query);
    const digits = q.replace(/\D/g, "");
    const list = members.filter((m) => {
      if (q && !norm(m.name).includes(q) && !norm(m.plan).includes(q) && !(digits && m.phone.includes(digits))) return false;
      return match[filter](m);
    });
    const byName = (a: MemberRow, b: MemberRow) => a.name.localeCompare(b.name, "tr");
    if (sort === "end") return list.sort((a, b) => (a.endDate || "9999").localeCompare(b.endDate || "9999") || byName(a, b));
    if (sort === "debt") return list.sort((a, b) => b.overdueAmount - a.overdueAmount || byName(a, b));
    return list.sort(byName);
  }, [members, query, filter, sort]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-9">
      {/* Başlık */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[1.65rem] font-bold tracking-tight sm:text-[2.1rem]">{tx("Üyeler")}</h1>
          <p className="mt-1 text-[13px] text-ash sm:text-sm">
            {tx("{0} üye · {1} aktif üyelik", members.length, counts.active)}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setAddOpen(true)}
            className="flex h-9 items-center gap-2 rounded-lg border border-btn-line bg-btn px-3 text-[13px] font-semibold text-strong hover:bg-btn-hover sm:h-10 sm:px-4 sm:text-sm"
          >
            <UserPlus size={16} /> {tx("Üye ekle")}
          </button>
        </div>
      </div>

      {/* Sekmeler */}
      <div className="thin-scroll mt-6 flex gap-4 overflow-x-auto sm:gap-5 border-b border-line" role="tablist" aria-label={tx("Üye filtresi")}>
        {(Object.keys(filterLabels) as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 pb-3 pt-1 text-[13px] font-medium transition-colors sm:text-sm ${
              filter === f ? "border-blaze text-chalk" : "border-transparent text-ash hover:text-chalk"
            }`}
          >
            {tx(filterLabels[f])}
            <span className={`rounded px-1.5 text-xs tabular-nums ${filter === f ? "bg-blaze-dim text-blaze" : "bg-iron text-ash"}`}>
              {counts[f]}
            </span>
          </button>
        ))}
      </div>

      <section className="mt-5 overflow-hidden rounded-xl border border-line bg-coal">
        {/* Arama ve sıralama */}
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="relative w-full sm:max-w-sm">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tx("Ad, telefon veya paket ara")}
              aria-label={tx("Üyelerde ara")}
              className="h-10 w-full rounded-lg border border-line bg-ink pl-9 pr-3 text-sm placeholder:text-ash/70 focus:border-focus focus:outline-none"
            />
          </label>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label={tx("Sıralama")}
            className="h-10 rounded-lg border border-line bg-ink px-3 text-sm focus:border-focus focus:outline-none"
          >
            <option value="name">{tx("İsme göre")}</option>
            <option value="end">{tx("Bitiş tarihine göre")}</option>
            <option value="debt">{tx("Borca göre")}</option>
          </select>
        </div>

        {shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UserRound size={28} className="mx-auto text-ash" />
            <p className="mt-3 font-medium">{members.length === 0 ? tx("Henüz üye yok") : tx("Bu aramayla eşleşen üye yok")}</p>
            <p className="mt-1 text-sm text-ash">
              {members.length === 0 ? tx("Üye ekle düğmesiyle ilk üyeni ekle.") : tx("Farklı bir arama dene ya da Tümü sekmesine geç.")}
            </p>
          </div>
        ) : (
          <>
            {/* Masaüstü tablo */}
            <table className="hidden w-full text-left md:table">
              <thead>
                <tr className="border-b border-line bg-ink/40 text-sm text-ash">
                  <th className="px-5 py-3 font-medium">{tx("Üye")}</th>
                  <th className="px-4 py-3 font-medium">{tx("Paket")}</th>
                  <th className="px-4 py-3 font-medium">{tx("Bitiş tarihi")}</th>
                  <th className="px-4 py-3 font-medium">{tx("Durum")}</th>
                  <th className="px-4 py-3 font-medium">{tx("Bakiye")}</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((m) => (
                  <tr key={m.id} onClick={() => router.push(`/uyeler/${m.id}`)} className="cursor-pointer hover:bg-iron/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-iron text-xs font-semibold text-ash">
                          {initials(m.name)}
                        </span>
                        <div className="min-w-0">
                          <Link
                            href={`/uyeler/${m.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="block truncate font-medium hover:text-chalk"
                          >
                            {m.name}
                          </Link>
                          <p className="truncate text-sm text-ash tabular-nums">{fmtPhone(m.phone)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm">{m.plan || <span className="text-ash">—</span>}</td>
                    <td className="px-4 py-3 text-sm">
                      {m.endDate ? (
                        <>
                          <p>{fmtDate(m.endDate)}</p>
                          <p className="text-xs text-ash"><DaysText m={m} /></p>
                        </>
                      ) : (
                        <span className="text-ash">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge m={m} /></td>
                    <td className="px-4 py-3 text-sm">
                      {m.overdueAmount > 0 ? (
                        <span className="font-semibold text-blaze tabular-nums">{tx("{0} geciken", tl(m.overdueAmount))}</span>
                      ) : (
                        <span className="text-ash">{tx("Borç yok")}</span>
                      )}
                    </td>
                    <td className="pr-4 text-ash"><ChevronRight size={18} /></td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobil liste */}
            <ul className="divide-y divide-line md:hidden">
              {shown.map((m) => (
                <li key={m.id}>
                  <Link href={`/uyeler/${m.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-iron/40">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-iron text-[11px] font-semibold text-ash">
                      {initials(m.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14.5px] font-medium">{m.name}</p>
                      <p className="truncate text-[11.5px] text-ash">
                        {m.plan ? <>{m.plan} · <DaysText m={m} /></> : tx("Paket yok")}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge m={m} small />
                      {m.overdueAmount > 0 && <span className="text-[11.5px] font-semibold text-blaze tabular-nums">{tl(m.overdueAmount)}</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <AddMemberDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </main>
  );
}
