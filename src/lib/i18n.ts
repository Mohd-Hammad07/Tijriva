import type { Lang } from "@/types/tijriva";

export const NAV_ITEMS = [
  { id: "philosophy", en: "Why Tijriva", ar: "لماذا تيجريفا" },
  { id: "modules", en: "Modules", ar: "الوحدات" },
  { id: "workspace", en: "Live Workspace", ar: "مساحة العمل" },
  { id: "capabilities", en: "Capabilities", ar: "القدرات" },
  { id: "start", en: "Pricing", ar: "الأسعار" },
] as const;

export const COPY = {
  brand: {
    en: "Tijriva",
    ar: "تيجريفا",
    taglinePreEn: "Retail & ",
    taglineEmEn: "Market Intelligence",
    taglinePreAr: "اعرف السوق. ",
    taglineEmAr: "امتلك الفرصة.",
  },
  confidence: {
    High: { en: "High", ar: "مرتفعة" },
    Medium: { en: "Medium", ar: "متوسطة" },
    Low: { en: "Low", ar: "منخفضة" },
  },
} as const;

export function t(lang: Lang, en: string, ar: string): string {
  return lang === "ar" ? ar : en;
}
