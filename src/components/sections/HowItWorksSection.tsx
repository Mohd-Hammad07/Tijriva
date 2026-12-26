"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, ReceiptText } from "lucide-react";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import {
  EDITORIAL_EASE,
  MaskedReveal,
  ScrollFade,
} from "@/components/ui/MotionPrimitives";

import { useCanHover, useSafeReducedMotion } from "@/lib/useMediaCapabilities";

interface SourcePreview {
  id: string;
  label: string;
  label_ar: string;
  title_en: string;
  title_ar: string;
  meta_en: string;
  meta_ar: string;
  sales: string;
  costs: string;
  net: string;
  barLabel_en: string;
  barLabel_ar: string;
  barValue: string;
  barPercent: number;
  barColor: string;
  textColor: string;
  stepNum: string;
}

const SOURCES: readonly SourcePreview[] = [
  {
    id: "foodics",
    label: "Foodics CSV",
    label_ar: "ملف فودكس CSV",
    title_en: "Normalized POS Ledger",
    title_ar: "سجل نقاط البيع الموحّد",
    meta_en: "32 rows · Source verified",
    meta_ar: "32 صف · مطابق للمصدر",
    sales: "412,800",
    costs: "-350,880",
    net: "61,920",
    barLabel_en: "Top margin · Iced latte",
    barLabel_ar: "أعلى هامش · آيس لاتيه",
    barValue: "38%",
    barPercent: 38,
    barColor: "#5B3CC5",
    textColor: "#5B3CC5",
    stepNum: "01",
  },
  {
    id: "xlsx",
    label: "Excel (.xlsx)",
    label_ar: "ملف إكسل (.xlsx)",
    title_en: "Quality & Margin Audit",
    title_ar: "تدقيق الجودة والهوامش",
    meta_en: "184 rows · 2 flags caught",
    meta_ar: "184 صف · رصد تنبيهين",
    sales: "412,800",
    costs: "-350,880",
    net: "61,920",
    barLabel_en: "Flagged · Honey cake",
    barLabel_ar: "مرصود · كيكة العسل",
    barValue: "9%",
    barPercent: 18,
    barColor: "#E5364B",
    textColor: "#C2273B",
    stepNum: "02",
  },
  {
    id: "sheets",
    label: "Google Sheets",
    label_ar: "جداول جوجل المباشرة",
    title_en: "Operating Margin & Alerts",
    title_ar: "هامش التشغيل والتنبيهات",
    meta_en: "Live sync · Sentinel active",
    meta_ar: "مزامنة مباشرة · سنتينل نشط",
    sales: "412,800",
    costs: "-350,880",
    net: "61,920",
    barLabel_en: "Operating margin",
    barLabel_ar: "هامش التشغيل الصافي",
    barValue: "15.0%",
    barPercent: 52,
    barColor: "#0F9D91",
    textColor: "#0B7A70",
    stepNum: "03",
  },
];

const STEPS = [
  {
    num: "01",
    title_en: "Import & map columns",
    title_ar: "استيراد ومطابقة الأعمدة",
    desc_en:
      "Drop a Foodics, Marn, or Excel/CSV sales file and confirm date, product, revenue, and cost fields cleanly.",
    desc_ar:
      "ارفع ملف فودكس أو مرن أو Excel/CSV وأكّد حقول التاريخ والصنف والمبيعات والتكلفة بوضوح.",
  },
  {
    num: "02",
    title_en: "Flag duplicates & missing costs",
    title_ar: "فحص التكرارات والنواقص",
    desc_en:
      "Duplicate lines, blank unit costs, and date gaps are counted and flagged right away—never smoothed over silently.",
    desc_ar:
      "تُعد وتُظهر الأسطر المكررة والتكاليف المفقودة وفجوات التواريخ فوراً دون إخفاء أو تعديل صامت.",
  },
  {
    num: "03",
    title_en: "Trace every SAR figure",
    title_ar: "تتبّع كل رقم بالريال",
    desc_en:
      "Net profit, item margins, Sentinel >15% alerts, and Gemini Advisor citations link straight back to source rows.",
    desc_ar:
      "يرتبط صافي الربح والهوامش وتنبيهات سنتينل وإجابات المستشار الذكي بعدد الصفوف ومصدرها الدقيق.",
  },
] as const;

// 24 uniform triangular sawtooth notches across viewBox width 360
const SAWTOOTH_POINTS = [
  "0,0",
  ...Array.from({ length: 24 }, (_, i) => {
    const xMid = i * 15 + 7.5;
    const xEnd = (i + 1) * 15;
    return `${xMid},10 ${xEnd},0`;
  }),
].join(" ");

export function HowItWorksSection() {
  const { lang, setModal } = useTijrivaStore();
  const ar = lang === "ar";
  const prefersReducedMotion = useSafeReducedMotion();
  const canHover = useCanHover();
  const [sourceIdx, setSourceIdx] = useState(0);
  const src = SOURCES[sourceIdx] ?? SOURCES[0];

  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 relative overflow-hidden bg-[#FAF9F6] text-[#172554] py-14 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-[#D9DCEB]"
    >
      <div className="relative z-10 max-w-7xl mx-auto grid lg:grid-cols-12 gap-12 lg:gap-16 items-center">
        {/* Left: Editorial Header, Source Selector Pills, Compact 01-03 Steps & Action Link */}
        <div className="lg:col-span-6 space-y-7">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="h-[1.5px] w-7 bg-[#5B3CC5]" />
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#5B3CC5]">
                {ar ? "كيف يعمل النظام" : "HOW IT WORKS"}
              </p>
            </div>

            <MaskedReveal>
              <h2 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-[-0.03em] text-[#172554] leading-[1.08] text-balance">
                {ar
                  ? "من تصدير نقاط البيع إلى ربح موثّق خلال دقائق"
                  : "From POS export to verified net profit in minutes"}
              </h2>
            </MaskedReveal>

            <ScrollFade delay={0.08}>
              <p className="text-sm sm:text-base text-[#172554]/75 leading-relaxed max-w-xl">
                {ar
                  ? "اختر مصدر البيانات لمعاينة كيفية توحيد المبيعات والتكاليف وتدقيق الصفوف في سجل ربحي واحد."
                  : "Pick a POS format to inspect how Tijriva maps columns, audits missing costs, and computes verified profit."}
              </p>
            </ScrollFade>
          </div>

          {/* Interactive Source Selector Pills */}
          <ScrollFade delay={0.12}>
            <div
              role="tablist"
              aria-label={ar ? "مصادر البيانات" : "Data sources"}
              className="flex flex-wrap items-center gap-2.5"
            >
              {SOURCES.map((item, idx) => {
                const active = idx === sourceIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSourceIdx(idx)}
                    className={`cursor-pointer min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                      active
                        ? "bg-[#172554] text-white shadow-sm"
                        : `bg-white text-[#172554]/80 border border-[#D9DCEB] ${
                            canHover
                              ? "hover:border-[#5B3CC5]/60 hover:text-[#172554]"
                              : ""
                          }`
                    }`}
                  >
                    {ar ? item.label_ar : item.label}
                  </button>
                );
              })}
            </div>
          </ScrollFade>

          {/* Architectural Ruled 01-03 Steps synced to active source */}
          <div className="divide-y divide-[#D9DCEB] border-y border-[#D9DCEB]">
            {STEPS.map((step, idx) => {
              const active = idx === sourceIdx;
              return (
                <button
                  key={step.num}
                  type="button"
                  onClick={() => setSourceIdx(idx)}
                  className="w-full min-h-[60px] text-start py-4 flex items-start gap-4 group cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-lg"
                >
                  <span
                    className={`mt-0.5 inline-flex shrink-0 items-center justify-center h-6 px-2.5 rounded-full border font-num text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-[#5B3CC5] bg-[#5B3CC5] text-white"
                        : "border-[#D9DCEB] bg-white text-[#172554]/75 group-hover:border-[#5B3CC5]/60 group-hover:text-[#172554]"
                    }`}
                  >
                    {step.num}
                  </span>
                  <div className="space-y-1">
                    <h3
                      className={`text-sm sm:text-base font-semibold transition-colors ${
                        active
                          ? "text-[#172554]"
                          : "text-[#172554]/75 group-hover:text-[#172554]"
                      }`}
                    >
                      {ar ? step.title_ar : step.title_en}
                    </h3>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed transition-colors ${
                        active ? "text-[#172554]/80" : "text-[#172554]/60"
                      }`}
                    >
                      {ar ? step.desc_ar : step.desc_en}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Crisp Underlined Action Link */}
          <div>
            <button
              type="button"
              onClick={() => setModal("upload")}
              className="cursor-pointer min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#172554] pb-1 border-b border-[#172554]/35 hover:border-[#5B3CC5] hover:text-[#5B3CC5] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-sm"
            >
              <span>{ar ? "جرّب بملف نقاط البيع" : "Try with your POS file"}</span>
              <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" />
            </button>
          </div>
        </div>

        {/* Right: Tactile Paper Tilted Ledger Receipt with Sawtooth Edge */}
        <ScrollFade delay={0.14} className="lg:col-span-6 flex justify-center lg:justify-end">
          <div
            className={`w-full max-w-[440px] ${
              prefersReducedMotion || !canHover
                ? ""
                : ar
                  ? "lg:-rotate-[1.5deg] lg:hover:rotate-0 lg:hover:-translate-y-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  : "lg:rotate-[1.5deg] lg:hover:rotate-0 lg:hover:-translate-y-1 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            } drop-shadow-[0_24px_48px_rgba(23,37,84,0.12)]`}
          >
            {/* Main Paper Receipt Sheet */}
            <div className="bg-white border border-b-0 border-[#D9DCEB]/80 text-[#172554] px-7 sm:px-8 pt-7 pb-6">
              {/* Receipt Header */}
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-dashed border-[#172554]/20">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#172554]/80">
                  <ReceiptText className="w-4 h-4 text-[#5B3CC5]" />
                  <span>{ar ? "مقهى كورنر · الرياض" : "Corner Café · Riyadh"}</span>
                </div>
                <span className="font-num text-[11px] font-semibold uppercase tracking-[0.14em] text-[#172554]/55">
                  {ar ? "ر.س · SAR" : "SAR"}
                </span>
              </div>

              {/* Animated Receipt Content when Switching Formats */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={src.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                  className="pt-5 space-y-5"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-num text-[11px] font-semibold text-[#5B3CC5]">
                        {ar ? src.label_ar : src.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B7A70]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{ar ? src.meta_ar : src.meta_en}</span>
                      </span>
                    </div>
                    <h3 className="text-2xl font-bold tracking-[-0.02em] text-[#172554]">
                      {ar ? src.title_ar : src.title_en}
                    </h3>
                  </div>

                  {/* Line-Item Accounting Breakdown */}
                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-center justify-between text-[#172554]/75">
                      <span>{ar ? "إجمالي المبيعات الموثقة" : "Verified sales"}</span>
                      <span className="font-num font-medium text-[#172554]">
                        {src.sales}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[#172554]/75">
                      <span>
                        {ar ? "التكاليف والفواتير والفحص" : "Costs, waste & flags"}
                      </span>
                      <span className="font-num font-medium text-[#172554]">
                        {src.costs}
                      </span>
                    </div>
                  </div>

                  {/* Net Profit Subtotal */}
                  <div className="pt-3.5 border-t border-dashed border-[#172554]/20 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-[#172554]">
                      {ar ? "صافي الربح الموثّق" : "Verified net profit"}
                    </span>
                    <span className="font-num text-xl font-bold text-[#172554]">
                      {src.net}
                    </span>
                  </div>

                  {/* Margin / Verification Indicator Bar */}
                  <div className="pt-1 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span style={{ color: src.textColor }}>
                        {ar ? src.barLabel_ar : src.barLabel_en}
                      </span>
                      <span className="font-num text-[#172554]">
                        {src.barValue}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#172554]/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${src.barPercent}%` }}
                        transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: src.barColor }}
                      />
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Crisp Sawtooth Serrated Receipt Edge */}
            <svg
              viewBox="0 0 360 10"
              preserveAspectRatio="none"
              className="w-full h-[10px] block -mt-px"
              aria-hidden="true"
            >
              <polygon points={SAWTOOTH_POINTS} fill="#FFFFFF" />
            </svg>
          </div>
        </ScrollFade>
      </div>
    </section>
  );
}
