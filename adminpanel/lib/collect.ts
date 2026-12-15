import type { SupabaseClient } from "@supabase/supabase-js";

// Tahsilat eklemenin TEK yolu (Aidatlar ve üye sayfası bunu kullanır).
// Aidatın durumu veritabanında tahsilatlardan hesaplanır; burada yalnızca tahsilat satırı eklenir.
// amount boşsa kalan tutarın tamamı alınır.
export async function addCollection(
  supabase: SupabaseClient,
  paymentId: string,
  amountInput: string,
  method: string,
): Promise<{ error?: string; code?: "notFound" | "paid" | "amount" | "tooMuch" }> {
  const { data: p, error } = await supabase
    .from("payments")
    .select("amount_try, entries:payment_entries(amount_try)")
    .eq("id", paymentId)
    .single();
  if (error || !p) return { code: "notFound", error: error?.message };

  const collected = (p.entries ?? []).reduce((t: number, e: { amount_try: number }) => t + Number(e.amount_try), 0);
  const remaining = Math.round((Number(p.amount_try) - collected) * 100) / 100;
  if (remaining <= 0) return { code: "paid" };

  const raw = amountInput.trim().replace(/\s/g, "").replace(/\./g, "").replace(",", ".");
  const amount = raw === "" ? remaining : Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) return { code: "amount" };
  if (amount > remaining) return { code: "tooMuch" };

  const { error: insErr } = await supabase
    .from("payment_entries")
    .insert({ payment_id: paymentId, amount_try: amount, method });
  if (insErr) return { error: insErr.message };
  return {};
}

// Son tahsilatı geri al (yanlış girilen ödeme için)
export async function undoLastCollection(supabase: SupabaseClient, paymentId: string): Promise<{ error?: string }> {
  const { data, error } = await supabase
    .from("payment_entries")
    .select("id")
    .eq("payment_id", paymentId)
    .order("paid_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) return { error: error.message };
  if (!data?.length) return {};
  const { error: delErr } = await supabase.from("payment_entries").delete().eq("id", data[0].id);
  return delErr ? { error: delErr.message } : {};
}
