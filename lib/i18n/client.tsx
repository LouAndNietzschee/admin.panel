"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { makeT, setCurrentLang, type Lang } from "./index";

const LangContext = createContext<Lang>("tr");

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  setCurrentLang(lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT() {
  const lang = useContext(LangContext);
  return useMemo(() => makeT(lang), [lang]);
}

export const useLang = () => useContext(LangContext);
