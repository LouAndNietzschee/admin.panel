"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Ortak açılır pencere: Esc ve dışarı tıklama ile kapanır
export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const tx = useT();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="dialog-enter max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-line bg-coal p-6 sm:max-w-lg sm:rounded-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight">{title}</h2>
            {description && <p className="mt-1 text-sm text-ash">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded-md p-1.5 text-ash hover:text-chalk" aria-label={tx("Kapat")}>
            <X size={20} />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export const inputCls =
  "h-11 w-full rounded-lg border border-line bg-ink px-3.5 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none";

export const primaryBtn =
  "flex h-11 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337] disabled:opacity-60";

export const secondaryBtn = "h-11 rounded-lg border border-line px-5 text-sm font-semibold hover:bg-iron";
