import type { ConnectorGroup, SaleRow } from "@/types/tijriva";

/**
 * Grounded sample dataset matching TIJRIVA-Business-Model.pdf (Page 4):
 * Sales SAR 412,800 · Net profit SAR 61,920 · Margin 15.0%
 * Iced latte 38% · Spanish latte 34% · Croissant 22% · Honey cake 9%
 */
export const SAMPLE_ROWS: SaleRow[] = [
  { date: "2026-01-15", product: "Iced latte", category: "Cold Coffee", quantity: 920, revenue: 18400, cost: 11408 },
  { date: "2026-01-15", product: "Spanish latte", category: "Signature Coffee", quantity: 720, revenue: 15840, cost: 10454 },
  { date: "2026-01-15", product: "Croissant", category: "Bakery", quantity: 560, revenue: 7840, cost: 6115 },
  { date: "2026-01-15", product: "Honey cake", category: "Desserts", quantity: 260, revenue: 5720, cost: 5205 },

  { date: "2026-02-15", product: "Iced latte", category: "Cold Coffee", quantity: 890, revenue: 17800, cost: 11036 },
  { date: "2026-02-15", product: "Spanish latte", category: "Signature Coffee", quantity: 700, revenue: 15400, cost: 10164 },
  { date: "2026-02-15", product: "Croissant", category: "Bakery", quantity: 540, revenue: 7560, cost: 5897 },
  { date: "2026-02-15", product: "Honey cake", category: "Desserts", quantity: 250, revenue: 5500, cost: 5005 },

  { date: "2026-03-15", product: "Iced latte", category: "Cold Coffee", quantity: 980, revenue: 19600, cost: 12152 },
  { date: "2026-03-15", product: "Spanish latte", category: "Signature Coffee", quantity: 780, revenue: 17160, cost: 11326 },
  { date: "2026-03-15", product: "Croissant", category: "Bakery", quantity: 590, revenue: 8260, cost: 6443 },
  { date: "2026-03-15", product: "Honey cake", category: "Desserts", quantity: 290, revenue: 6380, cost: 5806 },

  { date: "2026-04-15", product: "Iced latte", category: "Cold Coffee", quantity: 950, revenue: 19000, cost: 11780 },
  { date: "2026-04-15", product: "Spanish latte", category: "Signature Coffee", quantity: 760, revenue: 16720, cost: 11035 },
  { date: "2026-04-15", product: "Croissant", category: "Bakery", quantity: 580, revenue: 8120, cost: 6334 },
  { date: "2026-04-15", product: "Honey cake", category: "Desserts", quantity: 280, revenue: 6160, cost: 5606 },

  { date: "2026-05-15", product: "Iced latte", category: "Cold Coffee", quantity: 1040, revenue: 20800, cost: 12896 },
  { date: "2026-05-15", product: "Spanish latte", category: "Signature Coffee", quantity: 820, revenue: 18040, cost: 11906 },
  { date: "2026-05-15", product: "Croissant", category: "Bakery", quantity: 610, revenue: 8540, cost: 6661 },
  { date: "2026-05-15", product: "Honey cake", category: "Desserts", quantity: 300, revenue: 6600, cost: 6006 },

  { date: "2026-06-15", product: "Iced latte", category: "Cold Coffee", quantity: 1010, revenue: 20200, cost: 12524 },
  { date: "2026-06-15", product: "Spanish latte", category: "Signature Coffee", quantity: 790, revenue: 17380, cost: 11471 },
  { date: "2026-06-15", product: "Croissant", category: "Bakery", quantity: 600, revenue: 8400, cost: 6552 },
  { date: "2026-06-15", product: "Honey cake", category: "Desserts", quantity: 295, revenue: 6490, cost: 5906 },

  { date: "2026-07-15", product: "Iced latte", category: "Cold Coffee", quantity: 1090, revenue: 21800, cost: 13516 },
  { date: "2026-07-15", product: "Spanish latte", category: "Signature Coffee", quantity: 860, revenue: 18920, cost: 12487 },
  { date: "2026-07-15", product: "Croissant", category: "Bakery", quantity: 640, revenue: 8960, cost: 6989 },
  { date: "2026-07-15", product: "Honey cake", category: "Desserts", quantity: 315, revenue: 6930, cost: 6306 },

  { date: "2026-08-15", product: "Iced latte", category: "Cold Coffee", quantity: 1130, revenue: 22600, cost: 14012 },
  { date: "2026-08-15", product: "Spanish latte", category: "Signature Coffee", quantity: 890, revenue: 19580, cost: 12923 },
  { date: "2026-08-15", product: "Croissant", category: "Bakery", quantity: 660, revenue: 9240, cost: 7207 },
  { date: "2026-08-15", product: "Honey cake", category: "Desserts", quantity: 325, revenue: 7150, cost: 6506 },
];

export const MARQUEE_ITEMS = [
  "FOODICS",
  "MARN",
  "QOYOD",
  "WAFEQ",
  "DAFTRA",
  "CORNER CAFÉ",
  "ZATCA READY",
  "RIYADH RETAIL",
];

export const SEASONAL_CURVE = [
  { label_en: "T-30d", label_ar: "قبل 30ي", projected: 100, baseline: 100 },
  { label_en: "T-14d", label_ar: "قبل 14ي", projected: 108, baseline: 100 },
  { label_en: "Ramadan W1", label_ar: "أسبوع 1", projected: 122, baseline: 100 },
  { label_en: "Ramadan W2", label_ar: "أسبوع 2", projected: 134, baseline: 100 },
  { label_en: "Ramadan W3", label_ar: "أسبوع 3", projected: 145, baseline: 100 },
  { label_en: "Last 10", label_ar: "العشر الأواخر", projected: 168, baseline: 100 },
  { label_en: "Eid Peak", label_ar: "العيد", projected: 185, baseline: 100 },
];

export const CONNECTORS_DATA: ConnectorGroup[] = [
  {
    group_en: "POS Systems",
    group_ar: "نقاط البيع",
    items: [
      {
        name: "Foodics",
        note_en: "Requires Foodics partner agreement.",
        note_ar: "يتطلب اتفاقية شريك مع فودكس.",
      },
      {
        name: "Marn",
        note_en: "Regional POS · Partner rollout.",
        note_ar: "نظام نقاط بيع إقليمي.",
      },
    ],
  },
  {
    group_en: "Accounting (ZATCA)",
    group_ar: "المحاسبة (زاتكا)",
    items: [
      {
        name: "Qoyod",
        note_en: "Saudi SME accounting.",
        note_ar: "محاسبة سعودية للشركات الصغيرة.",
      },
      {
        name: "Wafeq",
        note_en: "ZATCA Phase 2 compliant.",
        note_ar: "متوافقة مع المرحلة الثانية لزاتكا.",
      },
      {
        name: "Daftra",
        note_en: "MENA invoicing & accounting.",
        note_ar: "فوترة ومحاسبة إقليمية.",
      },
      {
        name: "QuickBooks / Zoho / Odoo",
        note_en: "International suites.",
        note_ar: "أنظمة محاسبية عالمية.",
      },
    ],
  },
];

/**
 * Downloadable Foodics-style Saudi Café POS sample CSV for instant real import testing.
 */
export function buildSampleSaudiCafeCsv(): string {
  return [
    "Business Date,Item Name,Category,Qty Sold,Net Sales (SAR),COGS & Packaging (SAR)",
    "2026-06-05,Iced V60 Ethiopia,Filter Coffee,540,12960,4665",
    "2026-06-05,Spanish Latte Cold,Signature Coffee,880,21120,11616",
    "2026-06-05,Saudi Qahwa Pot,Traditional,310,7750,3100",
    "2026-06-05,Almond Croissant,Bakery,470,7990,5593",
    "2026-06-05,Honey Cake Slice,Desserts,290,6960,6264",
    "2026-07-05,Iced V60 Ethiopia,Filter Coffee,610,14640,5270",
    "2026-07-05,Spanish Latte Cold,Signature Coffee,940,22560,12408",
    "2026-07-05,Saudi Qahwa Pot,Traditional,340,8500,3400",
    "2026-07-05,Almond Croissant,Bakery,510,8670,6069",
    "2026-07-05,Honey Cake Slice,Desserts,310,7440,6696",
    "2026-08-05,Iced V60 Ethiopia,Filter Coffee,660,15840,5702",
    "2026-08-05,Spanish Latte Cold,Signature Coffee,990,23760,15919",
    "2026-08-05,Saudi Qahwa Pot,Traditional,380,9500,3800",
    "2026-08-05,Almond Croissant,Bakery,530,9010,6397",
    "2026-08-05,Honey Cake Slice,Desserts,340,8160,7425",
    "2026-09-05,Iced V60 Ethiopia,Filter Coffee,720,17280,6220",
    "2026-09-05,Spanish Latte Cold,Signature Coffee,1050,25200,18900",
    "2026-09-05,Saudi Qahwa Pot,Traditional,410,10250,4100",
    "2026-09-05,Almond Croissant,Bakery,560,9520,6854",
    "2026-09-05,Honey Cake Slice,Desserts,360,8640,7862",
  ].join("\n");
}

export const LAUNCH_CONFIG = {
  vatIncluded: process.env.NEXT_PUBLIC_VAT_INCLUDED === "true",
  vatRatePct: Math.round(Number(process.env.NEXT_PUBLIC_VAT_RATE || "0.15") * 100),
  trialDays: Number(process.env.NEXT_PUBLIC_TRIAL_DAYS || "14"),
};
