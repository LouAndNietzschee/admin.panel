// CSV indirme (tarayıcıda). Excel'de Türkçe karakterler bozulmasın diye UTF-8 BOM eklenir;
// ayırıcı noktalı virgüldür (Türkçe Excel'de virgül ondalık ayırıcıdır).
const cell = (v: string | number) => {
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadCsv(fileName: string, header: string[], rows: (string | number)[][]) {
  const text = [header, ...rows].map((r) => r.map(cell).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
