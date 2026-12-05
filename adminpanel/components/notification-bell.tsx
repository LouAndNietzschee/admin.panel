"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Bell, CalendarClock, Dumbbell, Wallet } from "lucide-react";
import { getNotifications, type Notifications } from "@/lib/notifications";
import { useT } from "@/lib/i18n/client";
import { fmtDate, tl } from "@/lib/format";
import { useDismiss } from "./use-dismiss";

// Zil: tıklayınca bildirim listesi açılır (veriyi o an getirir)
export default function NotificationBell({ overdue }: { overdue: number }) {
  const tx = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Notifications | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setFailed(false);
    start(async () => {
      try {
        setData(await getNotifications());
      } catch {
        setFailed(true);
      }
    });
  };

  const total = data ? data.overdue.length + data.renewals.length + data.pt.length : 0;
  const row = "flex items-start gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-iron";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={overdue > 0 ? tx("Bildirimler: {0} gecikmiş aidat", overdue) : tx("Bildirimler")}
        className={`relative grid h-10 w-10 place-items-center rounded-[10px] text-soft transition-colors hover:bg-coal hover:text-chalk light:hover:bg-iron ${
          open ? "bg-coal text-chalk light:bg-iron" : ""
        }`}
      >
        <Bell size={20} strokeWidth={1.7} />
        {overdue > 0 && <span aria-hidden className="absolute right-2 top-2 h-[7px] w-[7px] rounded-full bg-alert ring-2 ring-ink" />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tx("Bildirimler")}
          className="dialog-in absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] rounded-xl border border-line bg-coal shadow-pop"
        >
          <p className="border-b border-line px-4 py-3 font-display text-lg font-semibold tracking-tight">{tx("Bildirimler")}</p>

          <div className="thin-scroll max-h-[min(440px,70vh)] overflow-y-auto p-1.5">
            {!data && pending && (
              <div className="space-y-2 p-2.5" aria-busy>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-10 animate-pulse rounded-lg bg-iron/70" />
                ))}
              </div>
            )}
            {failed && <p className="px-2.5 py-6 text-center text-sm text-ash">{tx("Bildirimler yüklenemedi. Tekrar deneyin.")}</p>}
            {data && !failed && total === 0 && (
              <p className="px-2.5 py-8 text-center text-sm text-ash">{tx("Şimdilik yeni bir şey yok.")}</p>
            )}

            {data && data.overdue.length > 0 && (
              <Section title={tx("Gecikmiş aidatlar")}>
                {data.overdue.map((o) => (
                  <Link key={o.id} href={`/uyeler/${o.memberId}`} onClick={close} className={row}>
                    <Icon tone="danger"><Wallet size={16} /></Icon>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{o.name}</span>
                      <span className="block text-xs text-ash">{tx("{0} gün gecikti", o.days)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-danger-fg">{tl(o.amount)}</span>
                  </Link>
                ))}
                {overdue > data.overdue.length && (
                  <Link href="/aidatlar" onClick={close} className="block px-2.5 py-1.5 text-xs font-medium text-ash hover:text-chalk">
                    {tx("Tümünü gör ({0})", overdue)}
                  </Link>
                )}
              </Section>
            )}

            {data && data.renewals.length > 0 && (
              <Section title={tx("Bu hafta biten üyelikler")}>
                {data.renewals.map((r) => (
                  <Link key={r.id} href={`/uyeler/${r.memberId}`} onClick={close} className={row}>
                    <Icon><CalendarClock size={16} /></Icon>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.name}</span>
                      <span className="block truncate text-xs text-ash">{r.plan}</span>
                    </span>
                    <span className="shrink-0 text-xs text-ash">{fmtDate(r.date)}</span>
                  </Link>
                ))}
              </Section>
            )}

            {data && data.pt.length > 0 && (
              <Section title={tx("Biten özel ders paketleri")}>
                {data.pt.map((p) => (
                  <Link key={p.id} href={`/pt/${p.id}`} onClick={close} className={row}>
                    <Icon><Dumbbell size={16} /></Icon>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="block text-xs text-ash">
                        {p.left === 1 ? tx("Son 1 ders kaldı") : tx("{0} ders kaldı", p.left)}
                        {p.expiresOn ? ` · ${tx("süre {0}", fmtDate(p.expiresOn))}` : ""}
                      </span>
                    </span>
                  </Link>
                ))}
              </Section>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="py-1">
      <p className="px-2.5 pb-1 pt-2 text-xs font-medium text-ash">{title}</p>
      {children}
    </div>
  );
}

function Icon({ tone, children }: { tone?: "danger"; children: React.ReactNode }) {
  return (
    <span
      aria-hidden
      className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${
        tone === "danger" ? "border-danger/25 bg-danger-bg text-danger-fg" : "border-chip-line bg-chip text-soft"
      }`}
    >
      {children}
    </span>
  );
}
