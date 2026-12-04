"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";
import { setLang } from "@/lib/i18n/actions";
import type { Lang } from "@/lib/i18n";

const OPTIONS: { value: Lang; code: string; name: string }[] = [
  { value: "tr", code: "TR", name: "Türkçe" },
  { value: "en", code: "EN", name: "English" },
];

// Dil seçici: "TR ⌄" düğmesi, tıklayınca açılan menü
export default function LangSwitch({ lang, className = "" }: { lang: Lang; className?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === lang) ?? OPTIONS[0];

  // Dışarı tıklayınca ya da Esc'ye basınca kapanır
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (value: Lang) => {
    setOpen(false);
    if (value === lang) return;
    start(async () => {
      await setLang(value);
      router.refresh();
    });
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Dil / Language: ${current.name}`}
        disabled={pending}
        className={`flex h-10 items-center gap-2.5 rounded-[10px] border border-[#232427] bg-[#18191b] px-3.5 text-sm text-[#c9ccd1] transition-colors hover:text-chalk ${
          pending ? "opacity-60" : ""
        }`}
      >
        {current.code}
        <ChevronDown size={15} className={`text-ash transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-44 rounded-xl border border-line bg-coal p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)]"
        >
          {OPTIONS.map((o) => {
            const on = o.value === lang;
            return (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                onClick={() => pick(o.value)}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm ${
                  on ? "bg-iron text-chalk" : "text-[#c3c8cf] hover:bg-iron/60"
                }`}
              >
                {o.name}
                <span className="text-xs text-ash">{o.code}</span>
                {on && <Check size={15} className="ml-auto text-blaze" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
