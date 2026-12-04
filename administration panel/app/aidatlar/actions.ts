"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type ActionState = { ok?: boolean; error?: string } | undefined;

function refresh() {
  revalidatePath("/");
  revalidatePath("/aidatlar");
  revalidatePath("/uyeler");
}

// Ödeme al
export async function collectPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("payment_id"));
  const method = String(formData.get("method") ?? "nakit");
  const supabase = await createClient();
  const { error } = await supabase
    .from("payments")
    .update({ status: "paid", paid_at: new Date().toISOString(), method })
    .eq("id", id);
  if (error) return { error: tx("Ödeme kaydedilemedi: {0}", error.message) };
  refresh();
  return { ok: true };
}

// Yanlış girilen ödemeyi geri al (tekrar "bekliyor" yapar)
export async function undoPayment(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase
    .from("payments")
    .update({ status: "pending", paid_at: null, method: null })
    .eq("id", id);
  if (error) return { error: tx("Geri alınamadı: {0}", error.message) };
  refresh();
  return { ok: true };
}
