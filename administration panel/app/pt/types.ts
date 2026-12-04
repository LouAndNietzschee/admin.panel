export type SessionStatus = "planned" | "done" | "no_show";

export type PtSession = {
  id: string;
  pkgId: string;
  date: string; // YYYY-MM-DD (Türkiye)
  time: string; // HH:MM
  minutes: number;
  status: SessionStatus;
  note: string;
  memberId: string;
  member: string;
  coachId: string;
  coach: string;
};

export type PtPackage = {
  id: string;
  memberId: string;
  member: string;
  coachId: string;
  coach: string;
  total: number;
  done: number;
  noShow: number;
  planned: number;
  price: number;
  paid: boolean;
  lessonMinutes: number;
  expiresOn: string;
  createdOn: string;
  note: string;
};

export type ClassSlot = {
  id: string;
  title: string;
  date: string;
  time: string;
  minutes: number;
  coachId: string;
  coach: string;
};

export type PtTemplate = {
  id: string;
  name: string;
  lessons: number;
  price: number;
  validityDays: number;
  lessonMinutes: number;
  active: boolean;
};

export type Coach = { id: string; name: string; rate: number | null };
export type Member = { id: string; name: string };

/** Paketin kullanılan (düşen) ders sayısı */
export const usedOf = (p: PtPackage) => p.done + p.noShow;
/** Kalan ders hakkı */
export const leftOf = (p: PtPackage) => p.total - usedOf(p);
/** Daha planlanabilecek ders sayısı */
export const plannableOf = (p: PtPackage) => p.total - usedOf(p) - p.planned;

export const statusLabel: Record<SessionStatus, string> = {
  planned: "Planlı",
  done: "Yapıldı",
  no_show: "Gelmedi",
};
