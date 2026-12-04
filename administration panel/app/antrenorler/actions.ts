"use server";

import { properName } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type ActionState = { ok?: boolean; error?: string } | undefined;

function refresh() {
  revalidatePath("/antrenorler");
  revalidatePath("/program");
  revalidatePath("/pt");
}

function read(formData: FormData) {
  return {
    full_name: properName(String(formData.get("full_name") ?? "")),
    phone: String(formData.get("phone") ?? "").replace(/[^\d+]/g, ""),
    email: String(formData.get("email") ?? "").trim().toLowerCase() || null,
    notes: String(formData.get("notes") ?? "").trim() || null, // branş
    pt_rate: (() => {
      const raw = String(formData.get("pt_rate") ?? "").trim();
      if (!raw) return null;
      const n = Number(raw.replace(/\./g, "").replace(",", "."));
      return Number.isFinite(n) ? n : NaN;
    })(),
  };
}

function validate(v: ReturnType<typeof read>) {
  if (v.full_name.length < 3) return "Ad soyad en az 3 harf olmalı.";
  if (v.phone && v.phone.length < 10) return "Geçerli bir telefon numarası gir.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return "E-posta adresi geçersiz.";
  if (v.pt_rate !== null && (Number.isNaN(v.pt_rate) || v.pt_rate < 0)) return "Ders başı ücret geçerli bir tutar olmalı.";
  return null;
}

const friendly = (code: string | undefined, msg: string) =>
  code === "23505"
    ? "Bu e-posta başka bir kişide kayıtlı."
    : code === "42501"
    ? "Antrenörleri sadece yönetici yönetebilir."
    : msg;

// Antrenör ekle
export async function addCoach(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const v = read(formData);
  const err = validate(v);
  if (err) return { error: tx(err) };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").insert({ ...v, role: "coach" });
  if (error) return { error: tx(friendly(error.code, tx("Eklenemedi: {0}", error.message))) };
  refresh();
  return { ok: true };
}

// Antrenör bilgilerini güncelle
export async function updateCoach(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id"));
  const v = read(formData);
  const err = validate(v);
  if (err) return { error: tx(err) };

  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").update(v).eq("id", id).select("id");
  if (error) return { error: tx(friendly(error.code, tx("Kaydedilemedi: {0}", error.message))) };
  if (!data?.length) return { error: tx("Antrenörleri sadece yönetici düzenleyebilir.") };
  refresh();
  return { ok: true };
}

// Ekipten çıkar: giriş hesabı yoksa kaydı siler, varsa yetkisini kaldırır.
// Verdiği derslerin kaydı kalır, sadece antrenör alanı boşalır.
export async function removeCoach(id: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { data: p } = await supabase.from("profiles").select("user_id, role").eq("id", id).single();
  if (!p) return { error: tx("Antrenör bulunamadı.") };
  if (p.role === "admin") return { error: tx("Yönetici ekipten çıkarılamaz.") };

  const { data, error } = p.user_id
    ? await supabase.from("profiles").update({ role: "digital" }).eq("id", id).select("id")
    : await supabase.from("profiles").delete().eq("id", id).select("id");

  if (error) return { error: tx(friendly(error.code, tx("Çıkarılamadı: {0}", error.message))) };
  if (!data?.length) return { error: tx("Antrenörleri sadece yönetici çıkarabilir.") };
  refresh();
  return { ok: true };
}
