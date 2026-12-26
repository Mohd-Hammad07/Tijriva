"use client";

import { useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { ArrowUpRight, ChevronDown, ChevronUp } from "lucide-react";
import type { ComputedMetrics, WorkspaceTab } from "@/types/tijriva";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { EDITORIAL_EASE, MaskedReveal } from "@/components/ui/MotionPrimitives";
import {
  useCanHover,
  useDesktopPinnedScroll,
  useSafeReducedMotion,
} from "@/lib/useMediaCapabilities";

interface CapabilitiesSectionProps {
  metrics: ComputedMetrics;
}

const SERVICES_ACCORDION = [
  {
    num: "01",
    tab: "overview" as WorkspaceTab,
    short_en: "Financials",
    short_ar: "المالية",
    title_en: "Financial & Product Intelligence",
    title_ar: "الذكاء المالي وربحية المنتجات",
    desc_en:
      "Net profit, margins, monthly break-even, and unit profitability ranked per item—each figure traced to its uploaded rows.",
    desc_ar:
      "صافي الربح والهوامش ونقطة التعادل وترتيب ربحية كل منتج مع ربط كل رقم بالصفوف المرفوعة.",
    pills_en: [
      "Net profit",
      "Product margin",
      "Break-even",
      "CSV / Excel import",
    ],
    pills_ar: ["صافي الربح", "هامش المنتج", "نقطة التعادل", "استيراد CSV/Excel"],
  },
  {
    num: "02",
    tab: "sentinel" as WorkspaceTab,
    short_en: "Sentinel",
    short_ar: "سنتينل",
    title_en: "Sentinel Early Warnings",
    title_ar: "تنبيهات سنتينل المبكرة",
    desc_en:
      "Rule-based detection for supplier price spikes (>15% MoM), margin compression, and discount creep.",
    desc_ar:
      "رصد آلي لقفزات أسعار الموردين (>15% شهرياً) وتآكل الهوامش وتضخم الخصومات.",
    pills_en: ["Cost spikes", "Severity ranking", "Owner approval"],
    pills_ar: ["قفزات التكلفة", "تصنيف الأولوية", "اعتماد المالك"],
  },
  {
    num: "03",
    tab: "seasons" as WorkspaceTab,
    short_en: "Seasons",
    short_ar: "المواسم",
    title_en: "Seasonal Intelligence",
    title_ar: "ذكاء المواسم",
    desc_en:
      "Ramadan and Eid demand curves with readiness milestones at 30, 14, and 7 days out.",
    desc_ar:
      "توقعات الطلب لموسم رمضان والعيد مع تذكيرات جاهزية قبل 30 و14 و7 أيام.",
    pills_en: ["Ramadan curve", "Eid peak", "T-30 / 14 / 7 reminders"],
    pills_ar: ["منحنى رمضان", "ذروة العيد", "تذكيرات 30 / 14 / 7"],
  },
  {
    num: "04",
    tab: "advisor" as WorkspaceTab,
    short_en: "AI Advisor",
    short_ar: "المستشار",
    title_en: "Arabic & English AI Advisor",
    title_ar: "المستشار الذكي (عربي وإنجليزي)",
    desc_en:
      "Tool-grounded answers and dynamic charts computed strictly from your verified figures—never inventing numbers.",
    desc_ar:
      "إجابات ورسوم بيانية مبنية حصراً على أرقامك المحسوبة عبر أدوات تحليل دقيقة دون أي تخمين.",
    pills_en: ["SAR impact", "Source trace", "Deterministic tools"],
    pills_ar: ["أثر بالريال", "تتبع المصدر", "أدوات حساب دقيقة"],
  },
];

export function CapabilitiesSection({ metrics }: CapabilitiesSectionProps) {
  const { lang, openAccordion, setOpenAccordion, setActiveTab, setModal } =
    useTijrivaStore();
  const ar = lang === "ar";
  const prefersReducedMotion = useSafeReducedMotion();
  const isDesktopPin = useDesktopPinnedScroll();
  const canHover = useCanHover();

  const sectionRef = useRef<HTMLElement>(null);
  const lastProgressRef = useRef(0);
  const prevIdxRef = useRef(0);
  const [direction, setDirection] = useState(1);

  const activeIdx = Math.max(0, Math.min(3, openAccordion));
  const activeTab: WorkspaceTab =
    SERVICES_ACCORDION[activeIdx]?.tab || "overview";

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    if (!isDesktopPin || prefersReducedMotion) return;
    if (Math.abs(v - lastProgressRef.current) < 0.01) return;
    lastProgressRef.current = v;

    const nextIdx = v < 0.25 ? 0 : v < 0.5 ? 1 : v < 0.75 ? 2 : 3;
    if (nextIdx !== prevIdxRef.current) {
      setDirection(nextIdx > prevIdxRef.current ? 1 : -1);
      prevIdxRef.current = nextIdx;
    }
    if (useTijrivaStore.getState().openAccordion !== nextIdx) {
      setOpenAccordion(nextIdx);
    }
  });

  const selectCapability = (idx: number) => {
    if (idx !== prevIdxRef.current) {
      setDirection(idx > prevIdxRef.current ? 1 : -1);
      prevIdxRef.current = idx;
    }
    if (useTijrivaStore.getState().openAccordion !== idx) {
      setOpenAccordion(idx);
    }

    const el = sectionRef.current;
    if (!el || !isDesktopPin) return;
    const totalScrollable = el.offsetHeight - window.innerHeight;
    if (totalScrollable <= 0) return;
    const sectionTop = el.getBoundingClientRect().top + window.scrollY;
    const targetProgress = (idx + 0.35) / 4;
    window.scrollTo({
      top: sectionTop + totalScrollable * targetProgress,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  const openInWorkspace = () => {
    setActiveTab(activeTab);
    document
      .getElementById("workspace")
      ?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  return (
    <section
      id="capabilities"
      ref={sectionRef}
      className={`scroll-mt-24 relative bg-[#F6F7FB] text-[#172554] border-b border-[#D9DCEB] ${
        isDesktopPin ? "h-[245vh]" : ""
      }`}
    >
      <div
        className={`${
          isDesktopPin
            ? "sticky top-0 min-h-[100svh] flex items-center py-10"
            : "py-14 sm:py-16 lg:py-24"
        } px-4 sm:px-6 lg:px-10 xl:px-12`}
      >
        <div className="max-w-7xl mx-auto w-full">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Live Preview Column */}
            <div className="lg:col-span-5 space-y-5">
              <div className="space-y-3">
                <div className="space-y-2 max-w-md">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5B3CC5]">
                      {ar ? "القدرات التحليلية" : "PLATFORM CAPABILITIES"}
                    </p>
                    <span className="font-num text-xs font-semibold text-[#172554]/65">
                      0{activeIdx + 1} / 04
                    </span>
                  </div>
                  {isDesktopPin && (
                    <div className="h-[2px] w-full rounded-full bg-[#172554]/10 overflow-hidden">
                      <motion.div
                        style={{
                          scaleX: scrollYProgress,
                          transformOrigin: ar ? "right" : "left",
                        }}
                        className="h-full w-full bg-[#5B3CC5]"
                      />
                    </div>
                  )}
                </div>

                <MaskedReveal>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] leading-[1.15] text-[#172554]">
                    {ar
                      ? "أربعة محركات مترابطة على دفتر بيانات موحّد."
                      : "Four verified engines on one normalized ledger."}
                  </h2>
                </MaskedReveal>
                <p className="text-sm text-slate-600 leading-relaxed max-w-md">
                  {ar
                    ? "اختر أي قدرة لمعاينة مخرجاتها الفعلية من بيانات مقهى كورنر أو بياناتك المرفوعة."
                    : "Select any capability to preview its computed output and test it inside the workspace."}
                </p>
              </div>

              {/* Mobile / Touch Selector Strip directly above Preview so output updates in-place */}
              {!isDesktopPin && (
                <div
                  role="tablist"
                  aria-label={ar ? "اختر القدرة" : "Select capability"}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                >
                  {SERVICES_ACCORDION.map((item, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => selectCapability(idx)}
                        className={`cursor-pointer min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] flex items-center justify-between gap-1.5 ${
                          active
                            ? "bg-[#5B3CC5] text-white border-[#5B3CC5]"
                            : "bg-white text-[#172554] border-[#D9DCEB]"
                        }`}
                      >
                        <span className="truncate">
                          {ar ? item.short_ar : item.short_en}
                        </span>
                        <span
                          className={`font-num text-[10px] ${
                            active ? "text-white/80" : "text-slate-400"
                          }`}
                        >
                          {item.num}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Navy Output Preview */}
              <div className="rounded-xl bg-[#172554] text-white p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <span className="text-[11px] font-num font-semibold text-[#CAD3EA] uppercase tracking-wider">
                    {ar
                      ? `معاينة القدرة 0${activeIdx + 1}`
                      : `CAPABILITY 0${activeIdx + 1} PREVIEW`}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-[#CAD3EA] font-semibold">
                    {ar ? "مباشر" : "Live output"}
                  </span>
                </div>

                <div className="min-h-[144px] flex flex-col justify-center">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeIdx}
                      initial={
                        prefersReducedMotion
                          ? false
                          : { opacity: 0, y: direction * 10 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, y: direction * -8 }
                      }
                      transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                    >
                      {activeIdx === 0 && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg bg-white/[0.06] border border-white/10 p-3">
                              <p className="text-[11px] text-[#CAD3EA]">
                                {metrics.netProfit !== null
                                  ? ar
                                    ? "صافي الربح"
                                    : "Net profit"
                                  : metrics.grossProfit !== null
                                    ? ar
                                      ? "مجمل الربح"
                                      : "Gross profit"
                                    : ar
                                      ? "إجمالي المبيعات"
                                      : "Total sales"}
                              </p>
                              <p className="font-num text-base sm:text-lg font-bold text-white mt-0.5">
                                SAR{" "}
                                {(
                                  metrics.netProfit ??
                                  metrics.grossProfit ??
                                  metrics.totalRevenue
                                ).toLocaleString("en-US")}
                              </p>
                            </div>
                            <div className="rounded-lg bg-white/[0.06] border border-white/10 p-3">
                              <p className="text-[11px] text-[#CAD3EA]">
                                {ar ? "نقطة التعادل" : "Break-even"}
                              </p>
                              <p className="font-num text-base sm:text-lg font-bold text-white mt-0.5">
                                SAR{" "}
                                {metrics.breakEvenMonthly.toLocaleString("en-US")}
                              </p>
                            </div>
                          </div>
                          <p className="text-xs text-[#CAD3EA] leading-relaxed">
                            {ar
                              ? "كل مؤشر مرتبط بعدد الصفوف ومستوى الثقة دون تخمين."
                              : "Every indicator traces back to exact row counts and data-quality checks."}
                          </p>
                        </div>
                      )}

                      {activeIdx === 1 && (
                        <div className="rounded-lg bg-white/[0.06] border border-[#F2A93B]/45 p-4 space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-[#F2A93B]" />
                            <p className="text-xs font-bold text-[#F2A93B]">
                              {ar
                                ? "ارتفاع تكلفة الحليب +18%"
                                : "Milk cost rose +18% MoM"}
                            </p>
                          </div>
                          <p className="text-xs text-[#CAD3EA] leading-relaxed">
                            {ar
                              ? "ضغط على الهامش 3.2 نقطة · الاقتراح: رفع اللاتيه ريالين (~5,100 ريال/شهر)."
                              : "Margin -3.2 pts · Suggestion: raise latte SAR 2 (~SAR 5,100/mo)."}
                          </p>
                        </div>
                      )}

                      {activeIdx === 2 && (
                        <div className="space-y-2">
                          {[
                            {
                              t: "T-30d",
                              l: ar
                                ? "تثبيت عقود الحليب والبن"
                                : "Lock dairy & coffee bean suppliers",
                            },
                            {
                              t: "T-14d",
                              l: ar
                                ? "مناوبات ما بعد الإفطار والسحور"
                                : "Finalize Iftar-to-Suhoor staffing",
                            },
                            {
                              t: "T-7d",
                              l: ar
                                ? "باقات رمضان ومخزون العيد"
                                : "Launch high-margin Ramadan bundles",
                            },
                          ].map((row) => (
                            <div
                              key={row.t}
                              className="flex items-center gap-3 rounded-lg bg-white/[0.06] border border-white/10 px-3 py-2 text-xs"
                            >
                              <span className="font-num font-bold text-white w-14 shrink-0 text-center bg-[#172554] rounded py-0.5">
                                {row.t}
                              </span>
                              <span className="text-[#CAD3EA] leading-snug">
                                {row.l}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {activeIdx === 3 && (
                        <div className="space-y-2.5 text-xs">
                          <div className="rounded-lg bg-white/[0.06] px-3.5 py-2.5 text-white font-medium">
                            {ar
                              ? "«لماذا انخفض ربحي هذا الشهر؟»"
                              : "“Why did my profit drop this month?”"}
                          </div>
                          <div className="rounded-lg bg-[#5B3CC5]/30 border border-[#5B3CC5]/50 px-3.5 py-2.5 text-[#CAD3EA] leading-relaxed">
                            {ar
                              ? "«تراجع الهامش 3.2 نقطة بسبب الحليب (+18%) وخصومات المساء. رفع اللاتيه بريالين يضيف ~5,100 ريال/شهر.»"
                              : "“Margin fell 3.2 pts: milk +18% and evening discounts high. Raising latte SAR 2 adds ~SAR 5,100/mo.”"}
                          </div>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/15">
                  <button
                    type="button"
                    onClick={openInWorkspace}
                    className={`cursor-pointer min-h-[40px] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA] rounded ${
                      canHover ? "hover:text-[#CAD3EA]" : ""
                    }`}
                  >
                    <span>
                      {ar
                        ? "جرّب هذه الوحدة في مساحة العمل"
                        : "Test this module in Workspace"}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal("connector")}
                    className={`cursor-pointer min-h-[40px] text-xs font-semibold text-[#CAD3EA] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA] rounded ${
                      canHover ? "hover:text-white" : ""
                    }`}
                  >
                    {ar ? "ربط الأنظمة" : "POS Connectors"}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Capabilities Accordion List */}
            <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
              {SERVICES_ACCORDION.map((item, idx) => {
                const isOpen = activeIdx === idx;
                const pills = ar ? item.pills_ar : item.pills_en;
                return (
                  <div
                    key={item.num}
                    className={`rounded-xl border transition-colors ${
                      isOpen
                        ? "border-[#5B3CC5] bg-white shadow-[0_6px_22px_rgba(91,60,197,0.08)]"
                        : `border-[#D9DCEB] bg-white ${
                            canHover ? "hover:border-[#5B3CC5]/50" : ""
                          }`
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectCapability(idx)}
                      aria-expanded={isOpen}
                      className="cursor-pointer w-full min-h-[60px] p-4 sm:p-5 flex items-center justify-between gap-3 sm:gap-4 text-start active:bg-[#F6F7FB]/70 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5]"
                    >
                      <div className="flex items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
                        <span
                          className={`w-9 h-9 rounded-full font-num text-xs font-bold inline-flex items-center justify-center shrink-0 leading-none transition-colors ${
                            isOpen
                              ? "bg-[#5B3CC5] text-white"
                              : "bg-[#F6F7FB] text-[#172554] border border-[#D9DCEB]"
                          }`}
                        >
                          {item.num}
                        </span>
                        <span className="text-sm sm:text-base lg:text-lg font-bold text-[#172554] leading-snug">
                          {ar ? item.title_ar : item.title_en}
                        </span>
                      </div>
                      <span
                        className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 transition-colors ${
                          isOpen
                            ? "bg-[#5B3CC5] text-white"
                            : "bg-[#F6F7FB] text-[#5B3CC5] border border-[#D9DCEB]"
                        }`}
                      >
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.28,
                            ease: EDITORIAL_EASE,
                          }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 sm:px-5 pb-4 sm:pb-5 ps-5 sm:ps-[68px] space-y-3">
                            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {ar ? item.desc_ar : item.desc_en}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {pills.map((pill) => (
                                <span
                                  key={pill}
                                  className="px-2.5 py-1 rounded-lg border border-[#D9DCEB] bg-[#F6F7FB] text-xs font-medium text-[#172554]"
                                >
                                  {pill}
                                </span>
                              ))}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
