import { createBrowserClient } from "@supabase/ssr";

// Tarayıcı tarafında ("use client" bileşenlerde) kullanılır
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
