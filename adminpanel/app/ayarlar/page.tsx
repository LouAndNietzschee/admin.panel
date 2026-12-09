import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getMe } from "@/lib/me";
import PanelShell from "@/components/panel-shell";
import PanelSkeleton from "@/components/panel-skeleton";
import SettingsView from "./settings-view";

export default function SettingsPage() {
  return (
    <Suspense fallback={<PanelSkeleton active="/ayarlar" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await connection();
  const { supabase, isStaff, profile, me } = await getMe();
  if (!isStaff || !profile) redirect("/");

  const [{ data: gym }, { data: mine }, { data: auth }] = await Promise.all([
    supabase.from("gyms").select("id, name, phone, logo_url").eq("id", profile.gym_id).single(),
    supabase.from("profiles").select("full_name, phone").eq("id", profile.id).single(),
    supabase.auth.getClaims(),
  ]);

  return (
    <PanelShell me={me}>
      <SettingsView
        isAdmin={profile.role === "admin"}
        gym={{ id: gym?.id ?? profile.gym_id, name: gym?.name ?? "", phone: gym?.phone ?? "", logo: gym?.logo_url ?? "" }}
        mine={{ name: mine?.full_name ?? "", phone: mine?.phone ?? "", email: (auth?.claims.email as string | undefined) ?? "", role: me.role }}
      />
    </PanelShell>
  );
}
