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
  // Oturum anahtarını yerelde doğrular (Supabase'e ayrıca istek atmaz)
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) redirect("/login");

  // Profil, özel ders otomatik tamamlama ve gecikmiş aidat sayısı aynı anda istenir
  const [{ data: profile, error }, auto, overdueRes, lang] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, gym_id, gym:gyms(name, logo_url)")
      .eq("user_id", userId)
      .maybeSingle(),
    // Saati geçen planlı özel dersleri "yapıldı" say (gelmeyenleri hoca kendisi işaretler)
    supabase.rpc("complete_past_pt_sessions"),
    // Menüdeki Aidatlar rozeti: vadesi geçmiş, ödenmemiş aidat sayısı
    supabase
      .from("payments")
      .select("id", { count: "exact", head: true })
      .neq("status", "paid")
      .lt("due_date", istanbulToday()),
    getLang(),
  ]);
  if (error) console.error("Profil okunamadı:", error.message);

  const isStaff = !!profile && ["admin", "coach"].includes(profile.role);
  if (isStaff && auto.error) console.error("Özel ders otomatik tamamlama:", auto.error.message);
  const overdue = isStaff ? (overdueRes.count ?? 0) : 0;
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
