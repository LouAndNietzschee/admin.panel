import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLang } from "@/lib/i18n/server";
import { istanbulToday } from "@/lib/dates";

export const roleLabels: Record<string, string> = {
  admin: "Yönetici",
  coach: "Antrenör",
  member: "Üye",
  digital: "Dijital üye",
};

// Giriş yapmış kişiyi ve profilini getirir; giriş yoksa /login'e yollar
export async function getMe() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, gym_id, gym:gyms(name, logo_url)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) console.error("Profil okunamadı:", error.message);

  const lang = await getLang();
  const isStaff = !!profile && ["admin", "coach"].includes(profile.role);

  // Menüdeki Aidatlar rozeti: vadesi geçmiş, ödenmemiş aidat sayısı
  let overdue = 0;
  if (isStaff) {
    // Saati geçen planlı özel dersleri "yapıldı" say (gelmeyenleri hoca kendisi işaretler)
    const auto = await supabase.rpc("complete_past_pt_sessions");
    if (auto.error) console.error("Özel ders otomatik tamamlama:", auto.error.message);

    const { count } = await supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .neq("status", "paid")
      .lt("due_date", istanbulToday());
    overdue = count ?? 0;
  }
  const gym = Array.isArray(profile?.gym) ? profile?.gym[0] : profile?.gym;

  return {
    supabase,
    profile,
    isStaff,
    me: {
      name: profile?.full_name || "Kullanıcı",
      role: roleLabels[profile?.role ?? ""] ?? "",
      gym: (gym as { name?: string } | null)?.name ?? "",
      logo: (gym as { logo_url?: string | null } | null)?.logo_url ?? "",
      lang,
      overdue,
    },
  };
}
