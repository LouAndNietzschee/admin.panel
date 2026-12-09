"use client";

import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { ChevronDown, Moon, Sun } from "lucide-react";
import { useT } from "@/lib/i18n/client";
import { useDismiss } from "./use-dismiss";

type Theme = "light" | "dark";

// Şu anki tema <html class="light"> üzerinden okunur, değişince bileşen yeniden çizilir
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => obs.disconnect();
}
const getTheme = (): Theme => (document.documentElement.classList.contains("light") ? "light" : "dark");

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.add("theme-switching");
  root.classList.toggle("light", theme === "light");
  document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
}

const OPTIONS: { value: Theme; label: string; Icon: typeof Sun }[] = [
  { value: "light", label: "Açık", Icon: Sun },
  { value: "dark", label: "Koyu", Icon: Moon },
];

/**
 * Tema seçici: düğmeye tıklayınca Açık / Koyu menüsü açılır.
 * "icon": üst çubuktaki ikon düğme (bilgisayar), "field": Ayarlar'daki seçim kutusu (mobil).
 */
export default function ThemeToggle({ variant = "icon" }: { variant?: "icon" | "field" }) {
  const tx = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const theme = useSyncExternalStore(subscribe, getTheme, () => "dark" as Theme);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const pick = (value: Theme) => {
    if (value !== theme) applyTheme(value);
    setOpen(false);
  };
  const Current = theme === "light" ? Sun : Moon;

  return (
    <div ref={ref} className={`relative ${variant === "field" ? "w-40" : ""}`}>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          title={tx("Tema")}
          aria-label={tx("Tema")}
          className={`grid h-10 w-10 place-items-center rounded-[10px] text-soft transition-colors hover:bg-coal hover:text-chalk light:hover:bg-iron ${
            open ? "bg-coal text-chalk light:bg-iron" : ""
          }`}
        >
          <Current size={19} strokeWidth={1.7} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={tx("Tema")}
          className="flex h-11 w-full items-center gap-2.5 rounded-lg border border-line bg-ink px-3 text-sm text-chalk transition-colors hover:border-hover-line"
        >
          <Current size={16} className="text-ash" />
          <span className="flex-1 text-left">{tx(theme === "light" ? "Açık" : "Koyu")}</span>
          <ChevronDown size={16} className={`text-ash transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}

      {open && (
        <div
          role="menu"
          aria-label={tx("Tema")}
          className={`dialog-in absolute z-50 rounded-xl border border-line bg-coal p-1 shadow-pop ${
            // Ayarlar'da sayfanın en altında durduğu için menü yukarı açılır
            variant === "field" ? "inset-x-0 bottom-full mb-2" : "right-0 top-full mt-2 w-36"
          }`}
        >
          {OPTIONS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={theme === value}
              onClick={() => pick(value)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-soft transition-colors hover:bg-iron hover:text-chalk"
            >
              <Icon size={16} />
              {tx(label)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
