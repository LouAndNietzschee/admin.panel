"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronUp, LogOut, Settings } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { setLang } from "@/lib/i18n/actions";
import { useT } from "@/lib/i18n/client";
import type { Lang } from "@/lib/i18n";
import { useDismiss } from "./use-dismiss";

const LANGS: { value: Lang; code: string }[] = [
  { value: "tr", code: "TR" },
  { value: "en", code: "EN" },
];

// Sol alttaki kullanıcı kartı: tıklayınca dil, ayarlar ve çıkış menüsü açılır
export default function UserMenu({
  name,
  role,
  lang,
  onNavigate,
}: {
  name: string;
  role: string;
  lang: Lang;
  onNavigate?: () => void;
}) {
  const tx = useT();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const pickLang = (value: Lang) => {
    if (value === lang) return;
    start(async () => {
      await setLang(value);
      router.refresh();
    });
  };

  const item = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-soft transition-colors hover:bg-iron hover:text-chalk";

  return (
    <div ref={ref} className="relative border-t border-line px-3 py-3">
      {open && (
        <div role="menu" className="dialog-in absolute inset-x-3 bottom-[calc(100%-4px)] z-50 rounded-xl border border-line bg-coal p-1.5 shadow-pop">
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <span id="lang-label" className="text-sm text-soft">{tx("Dil")}</span>
            <div role="radiogroup" aria-labelledby="lang-label" className={`flex rounded-lg border border-line p-0.5 ${pending ? "opacity-60" : ""}`}>
              {LANGS.map((l) => {
                const on = l.value === lang;
                return (
                  <button
                    key={l.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={pending}
                    onClick={() => pickLang(l.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      on ? "bg-btn text-chalk" : "text-ash hover:text-chalk"
                    }`}
                  >
                    {l.code}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mx-1.5 my-1 h-px bg-line" />
          <Link href="/ayarlar" role="menuitem" onClick={() => { close(); onNavigate?.(); }} className={item}>
            <Settings size={16} className="text-ash" />
            {tx("Ayarlar")}
          </Link>
          <form action={signOut}>
            <button type="submit" role="menuitem" className={item}>
              <LogOut size={16} className="text-ash" />
              {tx("Çıkış yap")}
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-iron ${open ? "bg-iron" : ""}`}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-chip-line bg-chip font-display text-lg font-bold text-strong">
          {name.charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{name}</span>
          <span className="block text-xs text-ash">{tx(role)}</span>
        </span>
        <ChevronUp size={16} className={`shrink-0 text-ash transition-transform ${open ? "" : "rotate-180"}`} />
      </button>
    </div>
  );
}
