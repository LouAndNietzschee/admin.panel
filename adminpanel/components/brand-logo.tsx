// Matwork logosu: M harfini çizen nabız çizgisi + "Matwork" yazısı.
// Renkler temadan gelir (currentColor), koyu ve açık temada kendiliğinden uyar.

type MarkProps = { size?: number; className?: string };

/** Sadece sembol. Küçük boyutlarda çizgi kalınlaşır ki sekmede kaybolmasın. */
export function MatworkMark({ size = 24, className }: MarkProps) {
  const stroke = size >= 60 ? 5 : size >= 30 ? 7 : 8.5;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} fill="none" aria-hidden className={className}>
      <path
        d="M8 63 H24 L36 33 L50 67 L64 33 L76 63 H92"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Kutu içinde sembol (uygulama ikonu görünümü). */
export function MatworkTile({ size = 36, className = "" }: MarkProps) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, borderRadius: size * 0.23 }}
      className={`grid shrink-0 place-items-center border border-chip-line bg-chip text-strong ${className}`}
    >
      <MatworkMark size={Math.round(size * (size < 30 ? 0.82 : 0.68))} />
    </span>
  );
}

/** Yazı: "Mat" düz, "work" italik ve bir ton açık. */
export function MatworkWordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`select-none font-brand leading-none tracking-[-0.01em] whitespace-nowrap ${className}`}>
      Mat<i className="text-brand-soft">work</i>
    </span>
  );
}

/** Kutu + yazı yan yana. size: kutunun piksel boyutu, yazı ona göre ölçeklenir. */
export function MatworkLogo({ size = 36, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex select-none items-center ${className}`} style={{ gap: size * 0.3 }} aria-label="Matwork" role="img">
      <MatworkTile size={size} />
      <span style={{ fontSize: Math.round(size * 0.95) }}>
        <MatworkWordmark className="text-chalk" />
      </span>
    </span>
  );
}
