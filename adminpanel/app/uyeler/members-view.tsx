"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, UserRound } from "lucide-react";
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
};

export type Filter = "all" | "active" | "ending" | "expired" | "overdue";

const filterLabels: Record<Filter, string> = {
  all: "Tümü",
  active: "Aktif",
  ending: "Bitiyor",
  expired: "Süresi dolmuş",
  overdue: "Gecikmiş ödeme",
};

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

// Türkçe büyük/küçük harf duyarsız arama
const norm = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/\s/g, "");

function StatusText({ m }: { m: MemberRow }) {
  const tx = useT();
  if (m.status === "none") return <span className="text-ash">{tx("Paket yok")}</span>;
  if (m.status === "expired") return <span className="text-ash">{Math.abs(m.daysLeft!)} {tx("gün önce bitti")}</span>;
  if (m.status === "ending")
    return <span className="text-blaze">{m.daysLeft === 0 ? tx("Bugün bitiyor") : tx("{0} gün kaldı", m.daysLeft)}</span>;
  return <span>{m.daysLeft} {tx("gün kaldı")}</span>;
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

  const counts = useMemo(
    () => ({
      all: members.length,
      active: members.filter((m) => m.status === "active" || m.status === "ending").length,
      ending: members.filter((m) => m.status === "ending").length,
      expired: members.filter((m) => m.status === "expired").length,
      overdue: members.filter((m) => m.overdueAmount > 0).length,
    }),
    [members]
  );

  const shown = useMemo(() => {
    const q = norm(query);
    return members.filter((m) => {
      if (q && !norm(m.name).includes(q) && !m.phone.includes(q.replace(/\D/g, "") || "§")) return false;
      if (filter === "active") return m.status === "active" || m.status === "ending";
      if (filter === "ending") return m.status === "ending";
      if (filter === "expired") return m.status === "expired";
      if (filter === "overdue") return m.overdueAmount > 0;
      return true;
    });
  }, [members, query, filter]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">{tx("Üyeler")}</h1>
          <p className="mt-1 text-ash">
            {members.length} {tx("üye,")} {counts.active} {tx("aktif üyelik")}
          </p>
        </div>
        <label className="relative w-full sm:w-72">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tx("İsim veya telefon")}
            aria-label={tx("Üyelerde ara")}
            className="h-10 w-full rounded-lg border border-line bg-coal pl-9 pr-3 text-sm placeholder:text-ash/70 focus:border-focus focus:outline-none"
          />
        </label>
      </div>

      {/* Filtreler */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={tx("Üye filtresi")}>
        {(Object.keys(filterLabels) as Filter[]).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors ${
              filter === f ? "border-blaze/60 bg-blaze-dim text-chalk" : "border-line text-ash hover:text-chalk"
            }`}
          >
            {tx(filterLabels[f])}
            <span className={`tabular-nums ${filter === f ? "text-blaze" : "text-ash/70"}`}>{counts[f]}</span>
          </button>
        ))}
      </div>

      <section className="mt-5 overflow-hidden rounded-2xl border border-line bg-coal">
        {shown.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <UserRound size={28} className="mx-auto text-ash" />
            <p className="mt-3 font-medium">
              {members.length === 0 ? tx("Henüz üye yok") : tx("Bu aramayla eşleşen üye yok")}
            </p>
            <p className="mt-1 text-sm text-ash">
              {members.length === 0
                ? tx("Sağ üstteki Üye ekle butonuyla ilk üyeni ekle.")
                : tx("Farklı bir isim dene ya da filtreyi Tümü yap.")}
            </p>
          </div>
        ) : (
          <>
            {/* Masaüstü tablo */}
            <table className="hidden w-full text-left md:table">
              <thead>
                <tr className="border-b border-line text-sm text-ash">
                  <th className="px-6 py-3.5 font-medium">{tx("Üye")}</th>
                  <th className="px-4 py-3.5 font-medium">{tx("Telefon")}</th>
                  <th className="px-4 py-3.5 font-medium">{tx("Paket")}</th>
                  <th className="px-4 py-3.5 font-medium">{tx("Üyelik")}</th>
                  <th className="px-6 py-3.5 text-right font-medium">{tx("Ödeme")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((m) => (
                  <tr key={m.id} onClick={() => router.push(`/uyeler/${m.id}`)} className="cursor-pointer hover:bg-iron/40">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-iron text-sm font-semibold text-ash">
                          {m.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                        </div>
                        <div className="min-w-0">
                          <Link href={`/uyeler/${m.id}`} onClick={(e) => e.stopPropagation()} className="block truncate font-medium hover:text-chalk">
                            {m.name}
                          </Link>
                          {(m.email || m.hasAccount) && (
                            <p className="truncate text-xs text-ash">{m.email || tx("Hesabı var")}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-sm tabular-nums text-ash">{fmtPhone(m.phone)}</td>
                    <td className="px-4 py-3.5 text-sm">{m.plan || <span className="text-ash">—</span>}</td>
                    <td className="px-4 py-3.5 text-sm">
                      <StatusText m={m} />
                      {m.endDate && <p className="text-xs text-ash">{fmtDate(m.endDate)}</p>}
                    </td>
                    <td className="px-6 py-3.5 text-right text-sm">
                      {m.overdueAmount > 0 ? (
                        <span className="font-semibold text-blaze tabular-nums">{tl(m.overdueAmount)} {tx("gecikmiş")}</span>
                      ) : (
                        <span className="text-ash">{tx("Güncel")}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobil liste */}
            <ul className="divide-y divide-line md:hidden">
              {shown.map((m) => (
                <li key={m.id}>
                  <Link href={`/uyeler/${m.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-iron/40">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-iron text-sm font-semibold text-ash">
                    {m.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{m.name}</p>
                    <p className="truncate text-xs text-ash">
                      {m.status === "none" ? tx("Paket yok") : <>{m.plan}, <StatusText m={m} /></>}
                    </p>
                  </div>
                  {m.overdueAmount > 0 && (
                    <span className="text-sm font-semibold tabular-nums text-blaze">{tl(m.overdueAmount)}</span>
                  )}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
