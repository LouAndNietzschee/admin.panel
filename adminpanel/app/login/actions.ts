"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";

export type AuthState = { error?: string; info?: string } | undefined;

const messages: Record<string, string> = {
  "Invalid login credentials": "E-posta veya şifre hatalı.",
  "Email not confirmed": "E-posta adresin henüz onaylanmamış. Gelen kutunu kontrol et.",
  "User already registered": "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.",
};

const tr = (msg: string) => messages[msg] ?? msg;

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const tx = await getT();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: tx("E-posta ve şifreyi gir.") };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: tx(tr(error.message)) };

  // Her girişte panel koyu temayla açılır; açık tema panelden yeniden seçilebilir
  (await cookies()).set("theme", "dark", { path: "/", maxAge: 31536000, sameSite: "lax" });
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
