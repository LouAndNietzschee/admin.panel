"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type ActionState = { ok?: boolean; error?: string } | undefined;

function refresh() {
  revalidatePath("/paketler");
  revalidatePath("/uyeler");
}

// Paket ekle veya güncelle (id varsa günceller)
export async function savePackage(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const price = Number(String(formData.get("price") ?? "").replace(/\./g, "").replace(",", "."));
  const days = Number(formData.get("duration_days") ?? 30);
  const includesVideos = formData.get("includes_videos") === "on";

  if (name.length < 2) return { error: tx("Paket adını yaz.") };
  if (!Number.isFinite(price) || price < 0) return { error: tx("Geçerli bir fiyat gir.") };
  if (!Number.isInteger(days) || days < 1 || days > 730) return { error: tx("Süre 1 ile 730 gün arasında olmalı.") };

  const row = { name, price_try: price, duration_days: days, includes_videos: includesVideos };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("packages").update(row).eq("id", id)
    : await supabase.from("packages").insert(row);

  if (error) {
    if (error.code === "42501") return { error: tx("Paketleri sadece yönetici değiştirebilir.") };
    return { error: tx("Kaydedilemedi: {0}", error.message) };
  }
  refresh();
  return { ok: true };
}

// Satışa aç / satıştan kaldır
export async function setPackageActive(id: string, active: boolean): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("packages").update({ active }).eq("id", id);
  if (error) return { error: tx("Değiştirilemedi: {0}", error.message) };
  refresh();
  return { ok: true };
}

// Hiç kullanılmamış paketi sil
export async function deletePackage(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.from("packages").delete().eq("id", id);
  if (error) {
    if (error.code === "23503")
      return { error: tx("Bu paketi kullanan üyelikler var, silinemez. Satıştan kaldırabilirsin.") };
    return { error: tx("Silinemedi: {0}", error.message) };
  }
  refresh();
  return { ok: true };
}
