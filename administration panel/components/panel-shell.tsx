"use client";

import { useEffect, useMemo, useState, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LogOut, Menu, Search, UserPlus, X } from "lucide-react";
import { gymInitials, isActive, navGroups } from "@/lib/nav";
import { setLastMe, type Me } from "@/lib/last-me";
import { signOut } from "@/app/login/actions";
import AddMemberDialog from "./add-member-dialog";
import { LangProvider } from "@/lib/i18n/client";
import { makeT } from "@/lib/i18n";
import LangSwitch from "./lang-switch";


export default function PanelShell({
  me,
  loading = false,
  children,
}: {
  me: Me;
  /** İskelet olarak gösteriliyorsa içerik animasyonsuz durur */
  loading?: boolean;
  children: React.ReactNode;
}) {
  const lang = me.lang ?? "tr";
  const tx = useMemo(() => makeT(lang), [lang]);
  const pathname = usePathname();
  useEffect(() => {
    if (!loading) setLastMe(me);
  }, [me, loading]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  // Sayfa değişince içerik geçiş yapar; menü ve üst bar sabit kalır (globals.css)
  return (
    <LangProvider lang={lang}>
    <ViewTransition enter={loading ? "none" : "page-in"} exit="page-out" default="none">
    <div className="min-h-screen bg-ink text-chalk lg:flex">
      {/* ---------- Kenar menü (masaüstünde sabit) ---------- */}
      <aside
        style={{ viewTransitionName: "app-sidebar" }}
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-line bg-coal transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/" className="flex min-w-0 items-center gap-3" title={me.gym}>
            {me.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={me.logo} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-iron object-contain" />
            ) : (
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[#2d2e31] bg-[#232427] text-[#f3f4f6] font-display text-lg font-bold">
                {gymInitials(me.gym || tx("Salonum"))}
              </span>
            )}
            <span className="truncate font-display text-[22px] font-bold leading-none tracking-tight">{me.gym || tx("Salonum")}</span>
          </Link>
          <button
            onClick={() => setMenuOpen(false)}
            className="rounded-md p-1 text-ash hover:text-chalk lg:hidden"
            aria-label={tx("Menüyü kapat")}
          >
            <X size={20} />
          </button>
        </div>

        <nav className="mt-3 flex-1 overflow-y-auto px-3 pb-4">
          {navGroups.map((group, gi) => (
            <div key={gi} className={gi > 0 ? "mt-3 border-t border-line pt-3" : ""}>
              {group.title && <p className="mb-1 px-3 text-xs font-medium text-ash/80">{tx(group.title)}</p>}
              <ul className="space-y-0.5">
                {group.items.map(({ label, icon: Icon, href, badge }) => {
                  const active = href !== undefined && isActive(href, pathname);
                  const base = "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium";
                  const count = badge === "overdue" ? (me.overdue ?? 0) : 0;

                  if (!href) {
                    return (
                      <li key={label}>
                        <span className={`${base} cursor-default whitespace-nowrap text-ash/50`} aria-disabled>
                          <Icon size={18} className="shrink-0" />
                          <span className="truncate">{tx(label)}</span>
                          <span className="ml-auto shrink-0 rounded bg-iron px-1.5 py-0.5 text-[11px] text-ash">{tx("Yakında")}</span>
                        </span>
                      </li>
                    );
                  }

                  return (
                    <li key={label}>
                      <Link
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`${base} transition-colors ${
                          active ? "bg-iron text-chalk" : "text-ash hover:bg-iron/60 hover:text-chalk"
                        }`}
                      >
                        {active && <NavIndicator />}
                        <Icon size={18} className={`shrink-0 ${active ? "text-blaze" : ""}`} />
                        <span className="truncate">{tx(label)}</span>
                        {count > 0 && (
                          <span
                            className="ml-auto rounded-full bg-[#3a1d1f] px-2 text-xs font-bold leading-5 text-[#ff8a8d] tabular-nums"
                            title={tx("{0} gecikmiş aidat", count)}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-line px-3 py-4">
          <div className="flex items-center gap-3 px-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[#2d2e31] bg-[#232427] text-[#f3f4f6] font-display text-lg font-bold">
              {me.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{me.name}</p>
              <p className="text-xs text-ash">{tx(me.role)}</p>
            </div>
            <form action={signOut}>
              <button type="submit" className="rounded-md p-1.5 text-ash hover:text-chalk" aria-label={tx("Çıkış yap")}>
                <LogOut size={17} />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />
      )}

      {/* ---------- İçerik ---------- */}
      <div className="min-w-0 flex-1">
        <header style={{ viewTransitionName: "app-header" }} className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line bg-ink/90 px-4 backdrop-blur sm:px-8">
          <button
            onClick={() => setMenuOpen(true)}
            className="rounded-md p-1.5 text-ash hover:text-chalk lg:hidden"
            aria-label={tx("Menüyü aç")}
          >
            <Menu size={22} />
          </button>

          {/* Arama: üyeler sayfasına gönderir */}
          {pathname.startsWith("/uyeler") ? (
            <div className="flex-1" />
          ) : (
          <form action="/uyeler" className="relative hidden max-w-sm flex-1 sm:block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
            <input
              name="q"
              placeholder={tx("Üye adı veya telefon ara")}
              aria-label={tx("Üye ara")}
              className="h-10 w-full rounded-lg border border-line bg-coal pl-9 pr-3 text-sm placeholder:text-ash/70 focus:border-[#55575c] focus:outline-none"
            />
          </form>
          )}

          <div className="ml-auto flex items-center gap-3">
            <button
              className="relative grid h-10 w-10 place-items-center rounded-[10px] text-[#d7d9dd] transition-colors hover:bg-coal hover:text-chalk"
              aria-label={(me.overdue ?? 0) > 0 ? tx("Bildirimler: {0} gecikmiş aidat", me.overdue ?? 0) : tx("Bildirimler")}
            >
              <Bell size={20} strokeWidth={1.7} />
              {(me.overdue ?? 0) > 0 && (
                <span aria-hidden className="absolute right-2 top-2 h-[7px] w-[7px] rounded-full bg-[#ff4d3d] ring-2 ring-ink" />
              )}
            </button>
            <LangSwitch lang={lang} />
            <button
              onClick={() => setAddOpen(true)}
              className="flex h-10 items-center gap-2.5 rounded-[10px] border border-[#2d2e31] bg-[#232427] px-4 text-[15px] font-semibold text-[#f3f4f6] transition-colors hover:border-[#3a3b3f] hover:bg-[#2a2b2e]"
            >
              <UserPlus size={18} strokeWidth={1.7} />
              <span className="hidden sm:inline">{tx("Üye ekle")}</span>
            </button>
          </div>
        </header>

        {children}
      </div>

      <AddMemberDialog open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
    </ViewTransition>
    </LangProvider>
  );
}

// Aktif menü öğesindeki turuncu çizgi. Sayfa değişince eski yerden yenisine kayar.
export function NavIndicator() {
  return (
    <span
      aria-hidden
      style={{ viewTransitionName: "nav-indicator" }}
      className="absolute bottom-2 left-0 top-2 w-[3px] rounded-full bg-blaze"
    />
  );
}
