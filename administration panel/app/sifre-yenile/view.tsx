"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { setNewPassword, type ResetState } from "../sifremi-unuttum/actions";
import { useT } from "@/lib/i18n/client";

const inputCls =
  "h-11 w-full rounded-lg border border-line bg-coal px-3.5 placeholder:text-ash/60 focus:border-[#55575c] focus:outline-none";

export default function NewPasswordView() {
  const tx = useT();
  const [state, action, pending] = useActionState<ResetState, FormData>(setNewPassword, undefined);

  return (
    <main className="grid min-h-screen place-items-center bg-ink px-6 py-12 text-chalk">
      <div className="w-full max-w-sm">
        <p className="mb-10 font-display text-3xl font-bold leading-none">{tx(BRAND.name)}</p>

        {state?.ok ? (
          <div>
            <CheckCircle2 size={32} className="text-blaze" />
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight">{tx("Şifren yenilendi")}</h1>
            <p className="mt-3 text-ash">{tx("Artık yeni şifrenle giriş yapabilirsin.")}</p>
            <Link href="/" className="mt-8 flex h-11 w-full items-center justify-center rounded-lg font-semibold border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337]">
              {tx("Panele git")}
            </Link>
          </div>
        ) : (
          <>
            <h1 className="font-display text-4xl font-bold tracking-tight">{tx("Yeni şifre belirle")}</h1>
            <p className="mt-2 text-ash">{tx("En az 8 karakterli yeni bir şifre seç.")}</p>
            <form action={action} className="mt-8 space-y-4">
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium">{tx("Yeni şifre")}</label>
                <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
              </div>
              <div>
                <label htmlFor="confirm" className="mb-1.5 block text-sm font-medium">{tx("Yeni şifre (tekrar)")}</label>
                <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} className={inputCls} />
              </div>
              {state?.error && (
                <p role="alert" className="rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3.5 py-2.5 text-sm">
                  {state.error}{" "}
                  {/süresi dolmuş/.test(state.error) && (
                    <Link href="/sifremi-unuttum" className="font-semibold underline">{tx("Yeni bağlantı iste")}</Link>
                  )}
                </p>
              )}
              <button
                type="submit"
                disabled={pending}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg font-semibold border border-[#3a3b3f] bg-[#2a2b2e] text-[#f3f4f6] hover:border-[#47484d] hover:bg-[#323337] disabled:opacity-60"
              >
                {pending && <Loader2 size={18} className="animate-spin" />} {tx("Şifreyi kaydet")}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
