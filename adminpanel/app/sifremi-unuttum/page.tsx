import { Suspense } from "react";
import { getLang } from "@/lib/i18n/server";
import { LangProvider } from "@/lib/i18n/client";
import LangSwitch from "@/components/lang-switch";
import ForgotPasswordView from "./view";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-ink" />}>
      <WithLang />
    </Suspense>
  );
}

async function WithLang() {
  const lang = await getLang();
  return (
    <LangProvider lang={lang}>
      <div className="fixed right-4 top-4 z-20">
        <LangSwitch lang={lang} />
      </div>
      <ForgotPasswordView />
    </LangProvider>
  );
}
