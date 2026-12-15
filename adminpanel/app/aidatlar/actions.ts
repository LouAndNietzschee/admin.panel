"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { addCollection, undoLastCollection } from "@/lib/collect";
import { collectError } from "@/lib/collect-error";

export type ActionState = { ok?: boolean; error?: string } | undefined;

function refresh() {
  revalidatePath("/");
  revalidatePath("/aidatlar");
  revalidatePath("/uyeler");
}

// Tahsilat al (tamamı ya da bir kısmı)
export async function collectPayment(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("payment_id"));
  const method = String(formData.get("method") ?? "nakit");
  const amount = String(formData.get("amount") ?? "");
  const supabase = await createClient();
  const res = await addCollection(supabase, id, amount, method);
  const msg = collectError(res, tx);
  if (msg) return { error: msg };
  refresh();
  return { ok: true };
}

// Son tahsilatı geri al (yanlış girilen ödeme için)
export async function undoPayment(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await undoLastCollection(supabase, id);
  if (error) return { error: tx("Geri alınamadı: {0}", error) };
  refresh();
  return { ok: true };
}
