"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CircleHelp, Eye, EyeOff, Loader2 } from "lucide-react";
import { signIn, type AuthState } from "./actions";
import { BRAND, whatsappLink } from "@/lib/brand";
import { MatworkLogo } from "@/components/brand-logo";
import { useT } from "@/lib/i18n/client";

export default function LoginView() {
  const tx = useT();
  const [showPw, setShowPw] = useState(false);
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, undefined);

  return (
    <div className="grid min-h-screen bg-ink text-chalk lg:grid-cols-[1.08fr_1fr]">
      {/* ---------- Sol: marka alanı (her temada koyu) ---------- */}
      <section className="brand-dark relative hidden overflow-hidden border-r border-line bg-[#151618] text-chalk lg:flex lg:flex-col lg:p-14">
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

        <MatworkLogo size={38} className="relative" />

        <div className="relative my-auto text-center">
          <h1 className="font-display text-[clamp(3rem,4.6vw,4.75rem)] font-bold leading-[0.98] tracking-tight">
            {tx("Salonunu yönetmenin")}
            <br />
            <span className="text-ash">{tx("en sade yolu.")}</span>
          </h1>
          <p className="mx-auto mt-7 max-w-lg text-lg leading-relaxed text-ash">{tx(BRAND.tagline)}</p>
        </div>

        <p className="relative text-center text-sm text-ash">© 2026 Matwork · {tx("Spor salonları için yönetim paneli")}</p>
      </section>

      {/* ---------- Sağ: form ---------- */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <MatworkLogo size={34} className="mb-10 lg:hidden" />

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
                  className="h-11 w-full rounded-lg border border-line bg-coal px-3.5 pr-11 placeholder:text-ash/60 focus:border-focus focus:outline-none"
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
              <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-chalk">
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
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg font-semibold transition-colors border border-btn-line bg-btn text-strong hover:border-hover-line hover:bg-btn-hover disabled:opacity-60"
            >
              {pending && <Loader2 size={18} className="animate-spin" />}
              {tx("Giriş yap")}
            </button>
          </form>

          <div className="mt-8 border-t border-line pt-6 text-sm text-ash">
            <p className="flex gap-2.5">
              <CircleHelp size={16} className="mt-0.5 shrink-0" />
              <span>
                {tx("Giriş yapmakta sorun mu yaşıyorsun?")}{" "}
                <a href={whatsappLink(tx("Merhaba, Matwork paneline giriş yapmakta sorun yaşıyorum."))} target="_blank" rel="noopener noreferrer" className="font-semibold text-chalk hover:underline">
                  {tx("Destek ekibine ulaş")}
                </a>
              </span>
            </p>
          </div>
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
        className="h-11 w-full rounded-lg border border-line bg-coal px-3.5 placeholder:text-ash/60 focus:border-focus focus:outline-none"
        {...rest}
      />
    </div>
  );
}
