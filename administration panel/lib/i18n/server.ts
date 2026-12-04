import { cache } from "react";
import { cookies } from "next/headers";
import { isLang, LANG_COOKIE, makeT, setCurrentLang, type Lang } from "./index";

/** İstek başına dil (çerezden) */
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  const lang = isLang(v) ? v : "tr";
  setCurrentLang(lang);
  return lang;
});

export async function getT() {
  const lang = await getLang();
  setCurrentLang(lang);
  return makeT(lang);
}
