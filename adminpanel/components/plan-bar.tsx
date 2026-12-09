"use client";

import { useT } from "@/lib/i18n/client";
import { blockColor, totalMinutes, type Block } from "@/lib/lesson-plan";

// Dersin bölümlerini süreleriyle orantılı ince bir çubuk olarak gösterir
export default function PlanBar({ plan, className = "" }: { plan: Block[]; className?: string }) {
  const tx = useT();
  const total = totalMinutes(plan);
  if (!total) return null;
  return (
    <div
      className={`flex h-1.5 gap-px overflow-hidden rounded-full ${className}`}
      role="img"
      aria-label={plan.map((b) => tx("{0} {1} dakika", b.kind, b.minutes)).join(", ")}
    >
      {plan.map((b, i) => (
        <span key={i} className={blockColor(i)} style={{ flexGrow: b.minutes }} title={tx("{0}, {1} dk", b.kind, b.minutes)} />
      ))}
    </div>
  );
}
