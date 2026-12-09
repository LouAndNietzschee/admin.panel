// Son görülen kullanıcı bilgisi. Sayfa yüklenirken iskelette menü boş kalmasın diye tutulur.
import type { Lang } from "@/lib/i18n";

export type Me = { name: string; role: string; gym: string; logo?: string; lang?: Lang; overdue?: number };

let lastMe: Me | null = null;
export const getLastMe = () => lastMe;
export const setLastMe = (me: Me) => {
  lastMe = me;
};
