import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { getLang, getT } from "@/lib/i18n/server";
import { SITE_URL } from "@/lib/brand";
import { LangProvider } from "@/lib/i18n/client";
// import LangSwitch from "@/components/lang-switch";
import LoginView from "./view";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ink" />}>
      <WithLang />
    </Suspense>
  );
}

async function WithLang() {
  const lang = await getLang();
  const tx = await getT();
  return (
    <LangProvider lang={lang}>
      <div className="fixed right-4 top-4 z-20 flex items-center gap-2">
        {SITE_URL && (
          <a
            href={SITE_URL}
            className="flex h-10 items-center gap-2 rounded-[10px] px-3 text-sm text-ash transition-colors hover:text-chalk"
          >
            <ArrowLeft size={15} />
            {tx("Ana sayfa")}
          </a>
        )}
        {/* Dil seçici şimdilik gizli; geri açmak için alttaki satırın yorumunu kaldır */}
        {/* <LangSwitch lang={lang} /> */}
      </div>
      <LoginView />
    </LangProvider>
  );
}
