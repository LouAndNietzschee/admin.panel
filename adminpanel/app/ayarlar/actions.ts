"use server";

import { properName } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type ActionState = { ok?: boolean; error?: string } | undefined;

// Salon adı ve telefonu (sadece yönetici; veritabanı da bunu zorunlu tutuyor)
export async function updateGym(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "");
  if (name.length < 2) return { error: tx("Salon adını yaz.") };
  if (name.length > 60) return { error: tx("Salon adı en fazla 60 karakter olabilir.") };
  if (phone && (phone.length < 10 || phone.length > 13)) return { error: tx("Telefon numarası geçersiz.") };

  const supabase = await createClient();
  const { data, error } = await supabase.from("gyms").update({ name, phone: phone || null }).eq("id", id).select("id");
  if (error) return { error: tx("Kaydedilemedi: {0}", error.message) };
  if (!data?.length) return { error: tx("Salon bilgilerini sadece yönetici değiştirebilir.") };
  revalidatePath("/", "layout");
  return { ok: true };
}

// Logo tarayıcıdan depoya yüklendikten sonra adresini salona yazar (boş = logoyu kaldır)
export async function setGymLogo(gymId: string, url: string | null): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  if (url && !url.includes(`/gym-logos/${gymId}/`)) return { error: tx("Geçersiz logo adresi.") };

  if (!url) {
    const { data: files } = await supabase.storage.from("gym-logos").list(gymId);
    if (files?.length) await supabase.storage.from("gym-logos").remove(files.map((f) => `${gymId}/${f.name}`));
  }
  const { data, error } = await supabase.from("gyms").update({ logo_url: url }).eq("id", gymId).select("id");
  if (error) return { error: tx("Kaydedilemedi: {0}", error.message) };
  if (!data?.length) return { error: tx("Logoyu sadece yönetici değiştirebilir.") };
  revalidatePath("/", "layout");
  return { ok: true };
}

// Herkes kendi adını ve telefonunu değiştirebilir
export async function updateMyProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const name = properName(String(formData.get("full_name") ?? ""));
  const phone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "");
  if (name.length < 2) return { error: tx("Adını yaz.") };
  if (phone && (phone.length < 10 || phone.length > 13)) return { error: tx("Telefon numarası geçersiz.") };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: tx("Oturumun kapanmış, tekrar giriş yap.") };
  const { error } = await supabase.from("profiles").update({ full_name: name, phone: phone || null }).eq("user_id", user.id);
  if (error) return { error: tx("Kaydedilemedi: {0}", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

// Şifre değiştir: önce mevcut şifreyi doğrular
export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: tx("Yeni şifre en az 8 karakter olmalı.") };
  if (password !== confirm) return { error: tx("Yeni şifreler aynı değil.") };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: tx("Oturumun kapanmış, tekrar giriş yap.") };

  const check = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (check.error) return { error: tx("Mevcut şifre yanlış.") };

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { error: tx("Yeni şifre eskisiyle aynı olamaz.") };
    return { error: tx("Şifre değiştirilemedi: {0}", error.message) };
  }
  return { ok: true };
}
