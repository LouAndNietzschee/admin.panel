"use client";

import { Moon, Sun } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Koyu / açık tema düğmesi. Seçim çerezde saklanır, sayfa açılırken layout'taki betik uygular.
export default function ThemeToggle() {
  const tx = useT();

  const toggle = () => {
    const root = document.documentElement;
    const light = !root.classList.contains("light");
    root.classList.add("theme-switching");
    root.classList.toggle("light", light);
    document.cookie = `theme=${light ? "light" : "dark"}; path=/; max-age=31536000; samesite=lax`;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-switching")));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      title={tx("Temayı değiştir")}
      aria-label={tx("Temayı değiştir")}
      className="grid h-10 w-10 place-items-center rounded-[10px] text-soft transition-colors hover:bg-coal hover:text-chalk light:hover:bg-iron"
    >
      <Moon size={19} strokeWidth={1.7} className="light:hidden" />
      <Sun size={19} strokeWidth={1.7} className="hidden light:block" />
    </button>
  );
}
