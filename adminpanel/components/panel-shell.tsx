"use client";

import { useEffect, useMemo, useState, ViewTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardCheck, LayoutDashboard, Menu, Search, Settings, UserPlus, Users, Wallet, X } from "lucide-react";
import { isActive, navGroups } from "@/lib/nav";
import { MatworkLogo } from "./brand-logo";
import { setLastMe, type Me } from "@/lib/last-me";
import AddMemberDialog from "./add-member-dialog";
import { LangProvider } from "@/lib/i18n/client";
import { makeT } from "@/lib/i18n";
import NotificationBell from "./notification-bell";
import ThemeToggle from "./theme-toggle";
import UserMenu from "./user-menu";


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
          <Link href="/" className="flex min-w-0 items-center" aria-label="Matwork">
            <MatworkLogo size={32} />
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
          {navGroups.filter((g) => g.title !== "Sistem").map((group, gi) => (
            <div key={group.title} className={gi > 0 ? "mt-5" : ""}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-[0.08em] text-ash/80">{tx(group.title).toLocaleUpperCase(tx.locale)}</p>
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
                            className="ml-auto rounded-full bg-danger-bg px-2 text-xs font-bold leading-5 text-danger-fg tabular-nums"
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

        {/* Ayarlar sol altta, kullanıcı menüsünün üstünde */}
        <div className="px-3 pb-2">
          {(() => {
            const active = isActive("/ayarlar", pathname);
            return (
              <Link
                href="/ayarlar"
                onClick={() => setMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  active ? "bg-iron text-chalk" : "text-ash hover:bg-iron/60 hover:text-chalk"
                }`}
              >
                {active && <NavIndicator />}
                <Settings size={18} className={`shrink-0 ${active ? "text-blaze" : ""}`} />
                <span>{tx("Ayarlar")}</span>
              </Link>
            );
          })()}
        </div>
        <UserMenu name={me.name} role={me.role} lang={lang} />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMenuOpen(false)} aria-hidden />
      )}

      {/* ---------- İçerik ---------- */}
      <div className="min-w-0 flex-1 pb-[calc(4.25rem+env(safe-area-inset-bottom))] lg:pb-0">
        <header style={{ viewTransitionName: "app-header" }} className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-line bg-ink/90 px-4 backdrop-blur sm:px-8">
          <button
            onClick={() => setMenuOpen(true)}
            className="rounded-md p-1.5 text-ash hover:text-chalk lg:hidden"
            aria-label={tx("Menüyü aç")}
          >
            <Menu size={22} />
          </button>
          {/* Mobilde logo üst barda */}
          <Link href="/" className="lg:hidden" aria-label="Matwork">
            <MatworkLogo size={28} />
          </Link>

          {/* Arama: üyeler sayfasına gönderir */}
          {pathname.startsWith("/uyeler") ? (
            <div className="flex-1" />
          ) : (
          <form action="/uyeler" className="relative hidden max-w-sm flex-1 lg:block">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ash" />
            <input
              name="q"
              placeholder={tx("Üye adı veya telefon ara")}
              aria-label={tx("Üye ara")}
              className="h-10 w-full rounded-lg border border-line bg-coal pl-9 pr-3 text-sm placeholder:text-ash/70 focus:border-focus focus:outline-none"
            />
          </form>
          )}

          <div className="ml-auto flex items-center gap-2">
            {/* Mobilde tema Ayarlar sayfasında */}
            <div className="hidden lg:block">
              <ThemeToggle />
            </div>
            <NotificationBell overdue={me.overdue ?? 0} />
            <button
              onClick={() => setAddOpen(true)}
              className="ml-1 flex h-10 items-center gap-2.5 rounded-[10px] border border-chip-line bg-chip px-4 text-[15px] font-semibold text-strong transition-colors hover:border-btn-line hover:bg-btn"
            >
              <UserPlus size={18} strokeWidth={1.7} />
              <span className="hidden sm:inline">{tx("Üye ekle")}</span>
            </button>
          </div>
        </header>

        {children}
      </div>

      {/* ---------- Mobil alt menü: en sık kullanılan 5 sayfa ---------- */}
      <nav
        aria-label={tx("Hızlı menü")}
        style={{ viewTransitionName: "app-tabbar" }}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-coal/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {[
          { href: "/", label: "Genel bakış", icon: LayoutDashboard },
          { href: "/program", label: "Program", icon: CalendarDays },
          { href: "/yoklama", label: "Yoklama", icon: ClipboardCheck },
          { href: "/uyeler", label: "Üyeler", icon: Users },
          { href: "/aidatlar", label: "Aidatlar", icon: Wallet },
        ].map(({ href, label, icon: Icon }) => {
          const active = isActive(href, pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-[4.25rem] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? "text-blaze" : "text-ash"
              }`}
            >
              <Icon size={20} />
              <span className="truncate">{tx(label)}</span>
            </Link>
          );
        })}
      </nav>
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
