"use server";

import { properName } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { addCollection } from "@/lib/collect";
import { collectError } from "@/lib/collect-error";
import { istanbulToday } from "@/lib/dates";

export type ActionState = { ok?: boolean; error?: string } | undefined;

const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

function refresh(memberId: string) {
  revalidatePath("/");
  revalidatePath("/uyeler");
  revalidatePath(`/uyeler/${memberId}`);
}

// Üye bilgilerini güncelle
export async function updateMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const id = String(formData.get("id"));
  const fullName = properName(String(formData.get("full_name") ?? ""));
  const phone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const joinedOn = String(formData.get("joined_on") ?? "");

  if (fullName.length < 3) return { error: tx("Ad soyad en az 3 harf olmalı.") };
  if (phone.length < 10) return { error: tx("Geçerli bir telefon numarası gir.") };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: tx("E-posta adresi geçersiz.") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joinedOn) || joinedOn > istanbulToday()) {
    return { error: tx("Salona başlangıç tarihi geçersiz.") };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone, email, notes, joined_on: joinedOn })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") return { error: tx("Bu e-posta başka bir üyede kayıtlı.") };
    return { error: tx("Kaydedilemedi: {0}", error.message) };
  }
  refresh(id);
  return { ok: true };
}

// Üyeliği yenile: yeni üyelik + aidat kaydı
export async function renewMembership(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const memberId = String(formData.get("member_id"));
  const packageId = String(formData.get("package_id") ?? "");
  const startDate = String(formData.get("start_date") ?? "");
  const paidNow = formData.get("paid_now") === "on";
  const method = String(formData.get("method") ?? "nakit");

  if (!packageId) return { error: tx("Bir paket seç.") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: tx("Başlangıç tarihini seç.") };

  const supabase = await createClient();
  const { data: pkg } = await supabase
    .from("packages")
    .select("price_try, duration_days")
    .eq("id", packageId)
    .single();
  if (!pkg) return { error: tx("Paket bulunamadı.") };

  const { data: ms, error: msErr } = await supabase
    .from("memberships")
    .insert({
      member_id: memberId,
      package_id: packageId,
      start_date: startDate,
      end_date: addDays(startDate, pkg.duration_days),
    })
    .select("id")
    .single();
  if (msErr) return { error: tx("Üyelik kaydedilemedi: {0}", msErr.message) };

  const { error: payErr } = await supabase.from("payments").insert({
    member_id: memberId,
    membership_id: ms.id,
    amount_try: pkg.price_try,
    due_date: startDate,
    status: paidNow ? "paid" : "pending",
    paid_at: paidNow ? new Date().toISOString() : null,
    method: paidNow ? method : null,
  });
  if (payErr) return { error: tx("Üyelik yenilendi ama aidat kaydedilemedi: {0}", payErr.message) };

  refresh(memberId);
  return { ok: true };
}

// Bekleyen aidattan tahsilat al (tamamı ya da bir kısmı)
export async function markPaid(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const paymentId = String(formData.get("payment_id"));
  const memberId = String(formData.get("member_id"));
  const method = String(formData.get("method") ?? "nakit");
  const amount = String(formData.get("amount") ?? "");

  const supabase = await createClient();
  const msg = collectError(await addCollection(supabase, paymentId, amount, method), tx);
  if (msg) return { error: msg };
  refresh(memberId);
  return { ok: true };
}

// Üyeliği dondur: bitiş tarihi dondurulan gün kadar uzar (veritabanında tek işlem)
export async function freezeMembership(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const tx = await getT();
  const membershipId = String(formData.get("membership_id"));
  const memberId = String(formData.get("member_id"));
  const start = String(formData.get("start") ?? "");
  const end = String(formData.get("end") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return { error: tx("Tarihleri seçin.") };
  if (end < start) return { error: tx("Dondurma bitişi başlangıçtan önce olamaz.") };

  const supabase = await createClient();
  const { error } = await supabase.rpc("freeze_membership", { p_membership: membershipId, p_start: start, p_end: end });
  if (error) return { error: tx("Dondurulamadı: {0}", error.message) };
  refresh(memberId);
  return { ok: true };
}

// Dondurmayı bitir: kullanılmayan günler geri alınır; başlamamışsa iptal olur
export async function endFreeze(freezeId: string, memberId: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { error } = await supabase.rpc("end_freeze", { p_freeze: freezeId, p_on: istanbulToday() });
  if (error) return { error: tx("Dondurma bitirilemedi: {0}", error.message) };
  refresh(memberId);
  return { ok: true };
}

// Üyeyi tamamen sil (üyelik, ödeme ve yoklama geçmişi de silinir) — sadece yönetici
export async function deleteMember(memberId: string): Promise<ActionState> {
  const tx = await getT();
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").delete().eq("id", memberId).select("id");
  if (error) return { error: tx("Silinemedi: {0}", error.message) };
  if (!data?.length) return { error: tx("Üyeyi silmek için yönetici olman gerekiyor.") };
  revalidatePath("/");
  revalidatePath("/uyeler");
  return { ok: true };
}
