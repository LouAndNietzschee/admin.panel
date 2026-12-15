"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { loc } from "@/lib/i18n";

// Genel bakış ek kartları: son tahsilatlar, haftalık katılım
const tl = (n: number) => `₺${n.toLocaleString(loc())}`;

export function RecentCollections({ items }: { items: { id: string; name: string; amount: number; method: string; when: string }[] }) {
  const tx = useT();
  const methodLabel: Record<string, string> = { nakit: tx("Nakit"), kart: tx("Kart"), havale: tx("Havale") };
  return (
    <section className="rounded-xl border border-line bg-coal p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{tx("Son tahsilatlar")}</h2>
        <Link href="/aidatlar?liste=paid" className="text-sm font-medium text-ash hover:text-chalk">{tx("Tümü")}</Link>
      </div>
      {items.length === 0 ? (
        <p className="mt-4 text-sm text-ash">{tx("Henüz tahsilat yok.")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {items.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.name}</p>
                <p className="text-xs text-ash">{c.when} · {methodLabel[c.method] ?? c.method}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{tl(c.amount)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}


// Bu haftaki katılım: yoklaması alınan derslerde ders başına ortalama kişi
export function WeekAttendance({
  avg,
  prevAvg,
  total,
  top,
}: {
  avg: number | null;
  prevAvg: number | null;
  total: number;
  top: { title: string; avg: number }[];
}) {
  const tx = useT();
  const max = Math.max(1, ...top.map((t) => t.avg));
  const fmt = (n: number) => Math.round(n).toLocaleString(loc());
  return (
    <section className="rounded-xl border border-line bg-coal p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">{tx("Bu haftaki katılım")}</h2>
        <Link href="/yoklama" className="text-sm font-medium text-ash hover:text-chalk">{tx("Yoklama")}</Link>
      </div>
      {avg === null ? (
        <p className="mt-4 text-sm text-ash">{tx("Bu hafta henüz yoklama alınmadı.")}</p>
      ) : (
        <>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {fmt(avg)} <span className="text-base font-medium text-ash">{tx("kişi")}</span>
          </p>
          <p className="text-sm text-ash">{tx("Ders başına ortalama")}</p>
          <p className="mt-1 text-xs text-ash">
            {tx("Bu hafta {0} giriş", total)}
            {prevAvg !== null && ` · ${tx("geçen hafta ort. {0} kişi", fmt(prevAvg))}`}
          </p>
          {top.length > 0 && (
            <>
              <p className="mt-5 text-sm font-medium">{tx("En kalabalık dersler")}</p>
              <ul className="mt-2 space-y-2.5">
                {top.map((t) => (
                  <li key={t.title}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="truncate">{t.title}</span>
                      <span className="shrink-0 tabular-nums text-ash">{tx("ort. {0} kişi", fmt(t.avg))}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-iron">
                      <div className="h-full rounded-full bg-ash/70" style={{ width: `${(t.avg / max) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
