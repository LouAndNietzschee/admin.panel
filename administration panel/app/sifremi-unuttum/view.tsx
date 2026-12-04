"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ChevronLeft, Loader2, MailCheck } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { requestReset, type ResetState } from "./actions";
import { useT } from "@/lib/i18n/client";

export default function ForgotPasswordView() {
  const tx = useT();
  const [state, action, pending] = useActionState<ResetState, FormData>(requestReset, undefined);

  return (
    <main className="grid min-h-screen place-items-center bg-ink px-6 py-12 text-chalk">
      <div className="w-full max-w-sm">
        <p className="mb-10 font-display text-3xl font-bold leading-none">{tx(BRAND.name)}</p>

        {state?.ok ? (
          <div>
            <MailCheck size={32} className="text-blaze" />
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{tx("E-postanı kontrol et")}</h1>
            <p className="mt-3 text-ash">
              {tx("Bu adrese kayıtlı bir hesap varsa, şifreni yenilemen için bir bağlantı gönderdik. Gelen kutunu ve istenmeyen klasörünü kontrol et. Bağlantı bir saat geçerli.")}
            </p>
            <Link href="/login" className="mt-8 inline-flex items-center gap-1 text-sm font-semibold text-ash hover:text-chalk">
              <ChevronLeft size={16} /> {tx("Girişe dön")}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl font-bold tracking-tight">{tx("Şifreni mi unuttun?")}</h1>
            <p className="mt-2 text-ash">{tx("E-posta adresini yaz, şifreni yenilemen için bağlantı gönderelim.")}</p>

            <form action={action} className="mt-8 space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium">{tx("E-posta")}</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="ornek@mail.com"
                  className="h-11 w-full rounded-lg border border-line bg-coal px-3.5 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none"
                />
              </div>
              {state?.error && (
                <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">{state.error}</p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg font-semibold border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337] disabled:opacity-60"
              >
                {pending && <Loader2 size={18} className="animate-spin" />} {tx("Bağlantı gönder")}
              </button>
            </form>

            <Link href="/login" className="mt-8 inline-flex items-center gap-1 text-sm font-semibold text-ash hover:text-chalk">
              <ChevronLeft size={16} /> {tx("Girişe dön")}
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
