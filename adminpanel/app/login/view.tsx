"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { signIn, type AuthState } from "./actions";
import { BRAND } from "@/lib/brand";
import { useT } from "@/lib/i18n/client";

export default function LoginView() {
  const tx = useT();
  const [showPw, setShowPw] = useState(false);
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);

  return (
    <div className="grid min-h-screen bg-ink text-chalk lg:grid-cols-[1.1fr_1fr]">
      {/* ---------- Sol: marka alanı ---------- */}
      <section className="relative hidden overflow-hidden border-r border-line bg-coal lg:flex lg:flex-col lg:justify-between lg:p-14">
        {/* tatami deseni */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)",
            backgroundSize: "180px 90px",
            maskImage: "linear-gradient(to bottom, black 30%, transparent 95%)",
          }}
        />

        <p className="relative font-display text-3xl font-bold leading-none">{tx(BRAND.name)}</p>

        <div className="relative">
          <h1 className="font-display text-[clamp(4rem,7vw,7.5rem)] font-bold leading-[0.88] tracking-tight">
            Think.
            <br />
            Adapt.
            <br />
            <span className="text-blaze">Fight.</span>
          </h1>
          <p className="mt-8 max-w-md text-lg leading-relaxed text-ash">
            {tx(BRAND.tagline)}
          </p>
        </div>

        <p className="relative text-sm text-ash">{tx("MMA, BJJ, güreş, judo ve striking")}</p>
      </section>

      {/* ---------- Sağ: form ---------- */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <p className="mb-10 font-display text-3xl font-bold leading-none lg:hidden">{tx(BRAND.name)}</p>

          <h2 className="font-display text-4xl font-bold tracking-tight">
            {tx("Tekrar hoş geldin")}
          </h2>
          <p className="mt-2 text-ash">
            {tx("Devam etmek için hesabına giriş yap.")}
          </p>

<form action={action} className="mt-8 space-y-4">
            <Field label={tx("E-posta")} name="email" type="email" autoComplete="email" placeholder="ornek@mail.com" />

            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="password" className="text-sm font-medium">
                  {tx("Şifre")}
                </label>
                <Link href="/sifremi-unuttum" className="text-sm text-ash hover:text-chalk">
                  {tx("Şifremi unuttum")}
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="h-11 w-full rounded-lg border border-line bg-coal px-3.5 pr-11 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-2 text-ash hover:text-chalk"
                  aria-label={showPw ? tx("Şifreyi gizle") : tx("Şifreyi göster")}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {state?.error && (
              <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm text-chalk">
                {state.error}
              </p>
            )}
            {state?.info && (
              <p role="status" className="rounded-lg border border-line bg-iron px-3.5 py-2.5 text-sm">
                {state.info}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg font-semibold transition-colors border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337] disabled:opacity-60"
            >
              {pending && <Loader2 size={18} className="animate-spin" />}
              {tx("Giriş yap")}
            </button>
          </form>

          <p className="mt-8 text-sm text-ash">
            {tx("Salonunuz için panel açtırmak istiyorsanız bizimle iletişime geçin.")}
          </p>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  ...rest
}: { label: string; name: string; type?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        className="h-11 w-full rounded-lg border border-line bg-coal px-3.5 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none"
        {...rest}
      />
    </div>
  );
}
