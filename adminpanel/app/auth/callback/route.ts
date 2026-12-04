import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// E-postadaki bağlantıdan dönüş: kodu oturuma çevirir, sonra istenen sayfaya yollar
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${safeNext}`);
  }

  // Bağlantı geçersiz ya da süresi dolmuş
  return NextResponse.redirect(`${origin}/sifremi-unuttum`);
}
