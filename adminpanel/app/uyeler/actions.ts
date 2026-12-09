"use server";

import { properName } from "@/lib/format";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type AddMemberState = { ok?: boolean; error?: string; name?: string } | undefined;

const addDays = (ymd: string, days: number) => {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export async function addMember(_prev: AddMemberState, formData: FormData): Promise<AddMemberState> {
  const tx = await getT();
  const fullName = properName(String(formData.get("full_name") ?? ""));
  const phone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase() || null;
  const packageId = String(formData.get("package_id") ?? "");
  const startDate = String(formData.get("start_date") ?? "");
  const paidNow = formData.get("paid_now") === "on";
  const method = String(formData.get("method") ?? "nakit");

  if (fullName.length < 3) return { error: tx("Ad soyad en az 3 harf olmalı.") };
  if (phone.length < 10) return { error: tx("Geçerli bir telefon numarası gir.") };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: tx("E-posta adresi geçersiz.") };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return { error: tx("Başlangıç tarihini seç.") };

  const supabase = await createClient();

  // 1) Üye
  const { data: member, error: memberErr } = await supabase
    .from("profiles")
    .insert({ full_name: fullName, phone, email, role: "member" })
    .select("id")
    .single();

  if (memberErr) {
    if (memberErr.code === "23505") return { error: tx("Bu e-posta ile kayıtlı bir üye zaten var.") };
    if (memberErr.code === "42501") return { error: tx("Üye eklemek için yetkin yok.") };
    return { error: tx("Üye kaydedilemedi: {0}", memberErr.message) };
  }

  // 2) Paket seçildiyse üyelik + ilk aidat
  if (packageId) {
    const { data: pkg } = await supabase
      .from("packages")
      .select("price_try, duration_days")
      .eq("id", packageId)
      .single();

    if (pkg) {
      const { data: membership, error: msErr } = await supabase
        .from("memberships")
        .insert({
          member_id: member.id,
          package_id: packageId,
          start_date: startDate,
          end_date: addDays(startDate, pkg.duration_days),
        })
        .select("id")
        .single();

      if (msErr) return { error: tx("Üye eklendi ama üyelik kaydedilemedi: {0}", msErr.message) };

      const { error: payErr } = await supabase.from("payments").insert({
        member_id: member.id,
        membership_id: membership.id,
        amount_try: pkg.price_try,
        due_date: startDate,
        status: paidNow ? "paid" : "pending",
        paid_at: paidNow ? new Date().toISOString() : null,
        method: paidNow ? method : null,
      });

      if (payErr) return { error: tx("Üye eklendi ama aidat kaydedilemedi: {0}", payErr.message) };
    }
  }

  revalidatePath("/");
  revalidatePath("/uyeler");
  return { ok: true, name: fullName };
}
