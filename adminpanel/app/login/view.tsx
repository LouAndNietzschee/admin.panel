"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CircleHelp, Eye, EyeOff, Loader2 } from "lucide-react";
import { signIn, type AuthState } from "./actions";
import { BRAND, SITE_URL, whatsappLink } from "@/lib/brand";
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
              "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
            backgroundSize: "180px 90px",
            maskImage: "linear-gradient(to bottom, black 30%, transparent 95%)",
          }}
        />

        {SITE_URL ? (
          <a href={SITE_URL} aria-label={tx("Ana sayfa")} className="relative w-fit">
            <MatworkLogo size={38} />
          </a>
        ) : (
          <MatworkLogo size={38} className="relative" />
        )}

        <div className="relative my-auto text-center">
          <h1 className="font-brand text-[clamp(3.4rem,5.6vw,6.25rem)] font-normal leading-[0.95] tracking-[-0.025em]">
            {tx("Salonunu yönetmenin")}
            <br />
            <i className="text-brand-soft">{tx("en sade yolu.")}</i>
          </h1>
          <p className="mx-auto mt-7 max-w-md text-lg leading-relaxed text-ash">{tx(BRAND.tagline)}</p>
        </div>

        <p className="relative text-center text-sm text-ash">© 2026 Matwork · {tx("Spor salonları için yönetim paneli")}</p>
      </section>

      {/* ---------- Sağ: form ---------- */}
      <section className="flex items-center justify-center px-6 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          {SITE_URL ? (
            <a href={SITE_URL} aria-label={tx("Ana sayfa")} className="mb-10 block w-fit lg:hidden">
              <MatworkLogo size={34} />
            </a>
          ) : (
            <MatworkLogo size={34} className="mb-10 lg:hidden" />
          )}

          <h2 className="font-heading text-[2rem] font-bold leading-tight tracking-[-0.025em]">
            {tx("Hoş geldiniz")}
          </h2>
          <p className="mt-2 text-ash">
            {tx("Devam etmek için hesabınıza giriş yapın.")}
          </p>

<form action={action} className="mt-8 space-y-4">
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-label={tx("E-posta adresi")}
              placeholder={tx("E-posta adresi")}
              className="h-14 w-full rounded-xl border border-line bg-coal px-4 text-[15px] placeholder:text-ash focus:border-focus focus:outline-none"
            />

            <div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  aria-label={tx("Şifre")}
                  placeholder={tx("Şifre")}
                  className="h-14 w-full rounded-xl border border-line bg-coal px-4 pr-12 text-[15px] placeholder:text-ash focus:border-focus focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-ash hover:text-chalk"
                  aria-label={showPw ? tx("Şifreyi gizle") : tx("Şifreyi göster")}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <div className="mt-2 text-right">
                <Link href="/sifremi-unuttum" className="text-sm text-ash hover:text-chalk">
                  {tx("Şifremi unuttum")}
                </Link>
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
              className="flex h-14 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold transition-colors border border-btn-line bg-btn text-strong hover:border-hover-line hover:bg-btn-hover disabled:opacity-60"
            >
              {pending && <Loader2 size={18} className="animate-spin" />}
              {tx("Giriş yap")}
            </button>
          </form>

          <div className="mt-8 border-t border-line pt-6 text-sm text-ash">
            <p className="flex gap-2.5">
              <CircleHelp size={16} className="mt-0.5 shrink-0" />
              <span>
                {tx("Giriş yaparken sorun mu yaşıyorsunuz? Size yardımcı olmamız için")}{" "}
                <a href={whatsappLink(tx("Merhaba, Matwork paneline giriş yapmakta sorun yaşıyorum."))} target="_blank" rel="noopener noreferrer" className="font-semibold text-chalk hover:underline">
                  {tx("destek ekibimize ulaşın.")}
                </a>
              </span>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
