import {
  CalendarDays,
  ClipboardCheck,
  Dumbbell,
  LayoutDashboard,
  Package,
  Settings,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

export type NavItem = {
  label: string;
  icon: typeof Users;
  /** Yoksa sayfa henüz yapılmadı ("Yakında") */
  href?: string;
  /** Menüde sayı rozeti gösterilecekse hangi sayı */
  badge?: "overdue";
};

// Kenar menü: her gün kullanılanlar üstte, yönetim işleri altta
export const navGroups: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { label: "Genel bakış", icon: LayoutDashboard, href: "/" },
      { label: "Üyeler", icon: Users, href: "/uyeler" },
      { label: "Yoklama", icon: ClipboardCheck, href: "/yoklama" },
      { label: "Ders programı", icon: CalendarDays, href: "/program" },
      { label: "Özel dersler", icon: Dumbbell, href: "/pt" },
      { label: "Aidatlar", icon: Wallet, href: "/aidatlar", badge: "overdue" },
    ],
  },
  {
    title: "Yönetim",
    items: [
      { label: "Paketler", icon: Package, href: "/paketler" },
      { label: "Antrenörler", icon: UserCog, href: "/antrenorler" },
      { label: "Ayarlar", icon: Settings, href: "/ayarlar" },
    ],
  },
];

export const nav = navGroups.flatMap((g) => g.items);

export const isActive = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

// Logo yoksa kutuda gösterilecek kısaltma: "B2 Sport Academy" → "B2", "Demir Dövüş" → "DD"
export function gymInitials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  if (words[0].length <= 3) return words[0].toLocaleUpperCase("tr-TR");
  return words
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase("tr-TR"))
    .join("");
}
