// Ürünün adı, tanıtım metni ve iletişim bilgileri — değiştirmek için sadece burayı düzenle
export const BRAND = {
  name: "Matwork",
  tagline: "Spor salonları için yönetim paneli. Üyeler, aidatlar, dersler ve özel dersler tek yerde.",
};

// WhatsApp iletişim numarası (ülke koduyla, başında + ve 0 olmadan)
export const WHATSAPP = "905414878651";

/** Hazır mesajla WhatsApp sohbeti açan bağlantı */
export const whatsappLink = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

// Tanıtım sitesinin adresi (giriş ekranındaki logo ve "Ana sayfa" buraya gider; boşsa gösterilmez)
export const SITE_URL = "https://matwork.tr";
