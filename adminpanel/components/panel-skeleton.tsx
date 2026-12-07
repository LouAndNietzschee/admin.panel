"use client";

import { useSyncExternalStore } from "react";
import { navGroups } from "@/lib/nav";
import { getLastMe } from "@/lib/last-me";
import PanelShell, { NavIndicator } from "./panel-shell";
import { useT } from "@/lib/i18n/client";

const noop = () => () => {};

// Sayfa verisi gelirken gösterilen iskelet. Menü yerinde kalır, sadece içerik alanı yüklenir.
export default function PanelSkeleton({ active }: { active?: string }) {
  const tx = useT();
  // Sunucuda ve ilk açılışta kullanıcı bilinmez; sayfalar arası geçişte son bilinen kullanıcıyı gösteririz
  const me = useSyncExternalStore(noop, getLastMe, () => null);

  if (me) {
    return (
      <PanelShell me={me} loading>
        <ContentSkeleton />
      </PanelShell>
    );
  }

  return (
    <div className="min-h-screen bg-ink text-chalk lg:flex" aria-busy="true" aria-label={tx("Yükleniyor")}>
      <aside style={{ viewTransitionName: "app-sidebar" }} className="hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-coal lg:sticky lg:top-0 lg:flex">
        <div className="flex h-16 items-center gap-3 px-5">
          <div className="h-9 w-9 rounded-lg bg-iron" />
          <div className="h-5 w-28 rounded bg-iron" />
        </div>
        <nav className="mt-3 flex-1 px-3">
          {navGroups.map((group, gi) => (
            <div key={group.title} className={gi > 0 ? "mt-5" : ""}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-ash/80">{tx(group.title).toLocaleUpperCase(tx.locale)}</p>
              <div className="space-y-0.5">
                {group.items.map(({ label, icon: Icon, href }) => {
                  const on = href !== undefined && href === active;
                  return (
                    <span
                      key={label}
                      className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium ${
                        on ? "bg-iron text-chalk" : href ? "text-ash" : "text-ash/50"
                      }`}
                    >
                      {on && <NavIndicator />}
                      <Icon size={18} className={`shrink-0 ${on ? "text-blaze" : ""}`} />
                      <span className="truncate">{tx(label)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-line px-3 py-4">
          <div className="flex items-center gap-3 px-3">
            <div className="h-9 w-9 rounded-full bg-iron" />
            <div className="space-y-1.5">
              <div className="h-3 w-24 rounded bg-iron" />
              <div className="h-2.5 w-14 rounded bg-iron" />
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div style={{ viewTransitionName: "app-header" }} className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line bg-ink/90 px-4 sm:px-8">
          <div className="hidden h-10 max-w-sm flex-1 rounded-lg border border-line bg-coal sm:block" />
          <div className="ml-auto h-10 w-28 rounded-lg bg-coal" />
        </div>
        <ContentSkeleton />
      </div>
    </div>
  );
}

function ContentSkeleton() {
  const tx = useT();
  return (
    <div className="skeleton-enter mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-10" aria-busy="true" aria-label={tx("Yükleniyor")}>
      <div className="animate-pulse space-y-6">
        <div className="h-12 w-64 rounded-lg bg-coal" />
        <div className="h-4 w-96 max-w-full rounded bg-coal" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-28 rounded-2xl bg-coal" />
          <div className="h-28 rounded-2xl bg-coal" />
          <div className="h-28 rounded-2xl bg-coal" />
        </div>
        <div className="h-72 rounded-2xl bg-coal" />
      </div>
    </div>
  );
}
