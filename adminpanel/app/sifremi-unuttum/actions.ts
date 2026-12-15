"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type ResetState = { ok?: boolean; error?: string } | undefined;

export async function requestReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const tx = await getT();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: tx("Geçerli bir e-posta adresi yaz.") };

  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/sifre-yenile`,
  });

  // Güvenlik: hesabın var olup olmadığını söylemiyoruz. Sadece gönderim sınırına takılırsa uyarıyoruz.
  if (error && /rate limit/i.test(error.message)) {
    return { error: tx("Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.") };
  }
  if (error) console.error("Şifre sıfırlama:", error.message);
  return { ok: true };
}

export async function setNewPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const tx = await getT();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: tx("Şifre en az 8 karakter olmalı.") };
  if (password !== confirm) return { error: tx("Şifreler aynı değil.") };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/session/i.test(error.message)) return { error: tx("Bağlantının süresi dolmuş. Yeniden şifre sıfırlama bağlantısı iste.") };
    if (/different from the old/i.test(error.message)) return { error: tx("Yeni şifre eskisiyle aynı olamaz.") };
    return { error: tx("Şifre değiştirilemedi: {0}", error.message) };
  }
  return { ok: true };
}
