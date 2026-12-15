import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Her istekte oturumu yeniler ve giriş yapmamış kişiyi /login'e yollar
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Oturum anahtarını yerelde doğrular (her seferinde Supabase'e sormaz, daha hızlı).
  // Süresi dolmak üzereyse oturumu yeniler.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  const isLogin = path.startsWith("/login");
  // Giriş yapmadan açılabilen sayfalar
  const isPublic = isLogin || path.startsWith("/sifremi-unuttum") || path.startsWith("/auth/callback") ||
    // Uygulama manifesti ve Android alan adı doğrulaması (Google Play) herkese açık olmalı
    path === "/manifest.webmanifest" || path.startsWith("/.well-known/");

  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (user && isLogin) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  // Statik dosyalar ve görseller hariç her sayfada çalış
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
