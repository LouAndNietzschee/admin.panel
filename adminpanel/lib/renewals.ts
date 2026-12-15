// Yenileme listesi için TEK kural (genel bakış, bildirimler ve Üyeler sayfası aynı sonucu verir):
// her üyenin EN SON üyeliğine bakılır; o üyelik bugün ile 7 gün sonrası arasında bitiyorsa üye yenilenecektir.
// Sonraki dönemi önceden alınmış üye listeye girmez.
export function latestEnding<T extends { member_id: string; end_date: string }>(rows: T[], weekEnd: string): T[] {
  const latest = new Map<string, T>();
  for (const m of rows) {
    const prev = latest.get(m.member_id);
    if (!prev || m.end_date > prev.end_date) latest.set(m.member_id, m);
  }
  return [...latest.values()]
    .filter((m) => m.end_date <= weekEnd)
    .sort((a, b) => (a.end_date < b.end_date ? -1 : 1));
}
