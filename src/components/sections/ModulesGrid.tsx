"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ComputedMetrics, WorkspaceTab } from "@/types/tijriva";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import {
  EDITORIAL_EASE,
  MaskedReveal,
  ParallaxMedia,
  ScrollFade,
} from "@/components/ui/MotionPrimitives";
import {
  useCanHover,
  useDesktopPinnedScroll,
  useSafeReducedMotion,
} from "@/lib/useMediaCapabilities";

interface ModulesGridProps {
  metrics: ComputedMetrics;
  activeAlertsCount: number;
}

export function ModulesGrid({
  metrics,
  activeAlertsCount,
}: ModulesGridProps) {
  const { lang, setActiveTab } = useTijrivaStore();
  const ar = lang === "ar";
  const prefersReducedMotion = useSafeReducedMotion();
  const isDesktopPin = useDesktopPinnedScroll();
  const canHover = useCanHover();

  const sectionRef = useRef<HTMLElement>(null);
  const lastProgressRef = useRef(0);
  const prevIdxRef = useRef(0);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [direction, setDirection] = useState(1);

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
      setSelectedIdx(nextIdx);
    }
  });

  const selectStep = (idx: number) => {
    if (idx !== prevIdxRef.current) {
      setDirection(idx > prevIdxRef.current ? 1 : -1);
      prevIdxRef.current = idx;
      setSelectedIdx(idx);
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

  const openWorkspaceTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    document
      .getElementById("workspace")
      ?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
  };

  const items: {
    tab: WorkspaceTab;
    img: string;
    short_en: string;
    short_ar: string;
    title_en: string;
    title_ar: string;
    metric_en: string;
    metric_ar: string;
    desc_en: string;
    desc_ar: string;
  }[] = [
    {
      tab: "overview",
      img: "/images/exp_profit.jpg",
      short_en: "Profit",
      short_ar: "الأرباح",
      title_en: "Profit Intelligence",
      title_ar: "ذكاء صافي الربح",
      metric_en:
        metrics.netProfit !== null
          ? `SAR ${metrics.netProfit.toLocaleString("en-US")} net`
          : metrics.grossProfit !== null
            ? `SAR ${metrics.grossProfit.toLocaleString("en-US")} gross`
            : `SAR ${metrics.totalRevenue.toLocaleString("en-US")} sales`,
      metric_ar:
        metrics.netProfit !== null
          ? `${metrics.netProfit.toLocaleString("en-US")} ريال صافي`
          : metrics.grossProfit !== null
            ? `${metrics.grossProfit.toLocaleString("en-US")} ريال مجمل`
            : `${metrics.totalRevenue.toLocaleString("en-US")} ريال مبيعات`,
      desc_en:
        "Revenue, net profit, operating margin, and monthly break-even calculated directly from normalized sales and costs.",
      desc_ar:
        "الإيرادات وصافي الربح والهامش ونقطة التعادل الشهرية محسوبة مباشرة من المبيعات والتكاليف.",
    },
    {
      tab: "products",
      img: "/images/exp_products.jpg",
      short_en: "Margins",
      short_ar: "الهوامش",
      title_en: "Product Margin",
      title_ar: "ربحية المنتجات",
      metric_en: `${(metrics.marginPct ?? metrics.grossMarginPct ?? 0).toFixed(1)}% overall`,
      metric_ar: `${(metrics.marginPct ?? metrics.grossMarginPct ?? 0).toFixed(1)}% إجمالي`,
      desc_en:
        "Rank every drink and pastry by true margin (Iced latte 38%, Spanish latte 34%, Honey cake 9%) so pricing follows profit.",
      desc_ar:
        "رتّب كل مشروب وحلوى حسب الهامش الحقيقي (آيس لاتيه 38%، كيكة العسل 9%) ليكون التسعير مبنياً على الربح.",
    },
    {
      tab: "sentinel",
      img: "/images/exp_sentinel.jpg",
      short_en: "Sentinel",
      short_ar: "سنتينل",
      title_en: "Sentinel Alerts",
      title_ar: "تنبيهات سنتينل",
      metric_en: `${activeAlertsCount} active`,
      metric_ar: `${activeAlertsCount} نشط`,
      desc_en:
        "Rule-based detection flags >15% month-over-month cost spikes and discount creep with owner approval before changes.",
      desc_ar:
        "رصد آلي لقفزات التكلفة فوق 15% شهرياً وتضخم الخصومات مع اشتراط موافقة المالك قبل التنفيذ.",
    },
    {
      tab: "seasons",
      img: "/images/exp_seasons.jpg",
      short_en: "Seasons",
      short_ar: "المواسم",
      title_en: "Ramadan & Eid Planning",
      title_ar: "تخطيط رمضان والعيد",
      metric_en: "T-30 / 14 / 7d",
      metric_ar: "30 / 14 / 7 يوم",
      desc_en:
        "Prepare supplier lock-ins, Iftar-to-Suhoor shifts, and Eid bundle stock against a projected seasonal demand curve.",
      desc_ar:
        "جهّز عقود الموردين ومناوبات الإفطار والسحور ومخزون العيد وفق منحنى الطلب الموسمي المتوقع.",
    },
  ];

  const activeItem = items[selectedIdx] ?? items[0];

  return (
    <section
      id="modules"
      ref={sectionRef}
      className={`scroll-mt-24 relative bg-[#F6F7FB] text-[#172554] border-b border-[#172554]/10 ${
        isDesktopPin ? "h-[245vh]" : ""
      }`}
    >
      <div
        className={`${
          isDesktopPin
            ? "sticky top-0 min-h-[100svh] flex items-center py-12"
            : "py-14 sm:py-16 lg:py-24"
        } px-4 sm:px-6 lg:px-10 xl:px-12`}
      >
        <div className="max-w-7xl mx-auto w-full grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Engine Selector */}
          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
            <div className="space-y-2.5 max-w-md">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5B3CC5]">
                  {ar ? "الوحدات الأساسية" : "FOUR CORE ENGINES"}
                </p>
                <span className="font-num text-xs font-semibold text-[#172554]/65">
                  0{selectedIdx + 1} / 04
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

            {/* Mobile & Touch Tablet: Instant Tap Pill Selector Grid (Zero Dead Scroll) */}
            {!isDesktopPin ? (
              <div
                role="tablist"
                aria-label={ar ? "محركات المنصة" : "Core engines"}
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {items.map((item, idx) => {
                  const isSelected = idx === selectedIdx;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => selectStep(idx)}
                      className={`cursor-pointer min-h-[46px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] flex items-center justify-between gap-2 ${
                        isSelected
                          ? "bg-[#172554] text-white border-[#172554] shadow-sm"
                          : "bg-white text-[#172554] border-[#D9DCEB]"
                      }`}
                    >
                      <span className="truncate">
                        {ar ? item.short_ar : item.short_en}
                      </span>
                      <span
                        className={`font-num text-[10px] ${
                          isSelected ? "text-[#CAD3EA]" : "text-slate-400"
                        }`}
                      >
                        0{idx + 1}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Fine-pointer Desktop Stack */
              <div className="space-y-1">
                {items.map((item, idx) => {
                  const isSelected = idx === selectedIdx;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => selectStep(idx)}
                      className="cursor-pointer w-full min-h-[48px] text-start flex items-center gap-3 py-1 group transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-lg"
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="module-active-arrow"
                          transition={{ duration: 0.35, ease: EDITORIAL_EASE }}
                          className="shrink-0"
                        >
                          <ArrowRight className="w-7 h-7 sm:w-8 sm:h-8 text-[#5B3CC5] rtl:rotate-180" />
                        </motion.span>
                      )}
                      <MaskedReveal delay={idx * 0.03} className="pb-1">
                        <span
                          className={`block font-semibold tracking-[-0.03em] leading-[1.12] transition-colors duration-300 ${
                            isSelected
                              ? "text-[#172554]"
                              : canHover
                                ? "text-[#172554]/30 group-hover:text-[#172554]/70"
                                : "text-[#172554]/45"
                          }`}
                          style={{ fontSize: "clamp(2.1rem, 3.8vw, 3.4rem)" }}
                        >
                          {ar ? item.short_ar : item.short_en}
                        </span>
                      </MaskedReveal>
                    </button>
                  );
                })}
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.p
                key={activeItem.tab}
                initial={
                  prefersReducedMotion ? false : { opacity: 0, y: direction * 10 }
                }
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: direction * -8 }}
                transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
                className="text-sm sm:text-base text-slate-600 max-w-md leading-relaxed"
              >
                {ar ? activeItem.desc_ar : activeItem.desc_en}
              </motion.p>
            </AnimatePresence>
          </div>

          {/* Right Architectural Framed Visual Card */}
          <ScrollFade className="lg:col-span-6">
            <motion.div
              key={activeItem.tab}
              initial={
                prefersReducedMotion
                  ? false
                  : { opacity: 0.85, y: direction * 12 }
              }
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, ease: EDITORIAL_EASE }}
              className="rounded-2xl bg-white border border-[#172554]/10 p-4 sm:p-5 space-y-4 shadow-[0_12px_36px_rgba(23,37,84,0.05)]"
            >
              <ParallaxMedia
                range={4}
                className="w-full aspect-[16/10] rounded-xl bg-[#172554]"
              >
                <div className="relative w-full h-full">
                  {items.map((item, idx) => {
                    const isActive = idx === selectedIdx;
                    return (
                      <motion.div
                        key={item.img}
                        initial={false}
                        animate={{
                          opacity: isActive ? 1 : 0,
                          scale: isActive ? 1 : 1.03,
                        }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.45,
                          ease: EDITORIAL_EASE,
                        }}
                        style={{ zIndex: isActive ? 2 : 1 }}
                        className="absolute inset-0 w-full h-full"
                      >
                        <Image
                          src={item.img}
                          alt={ar ? item.title_ar : item.title_en}
                          fill
                          priority={idx === 0}
                          sizes="(max-width: 1024px) 100vw, 50vw"
                          className="object-cover"
                        />
                      </motion.div>
                    );
                  })}
                </div>
              </ParallaxMedia>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div>
                  <h3 className="text-lg font-bold text-[#172554]">
                    {ar ? activeItem.title_ar : activeItem.title_en}
                  </h3>
                  <span className="font-num text-xs font-semibold text-[#0B7A70]">
                    {ar ? activeItem.metric_ar : activeItem.metric_en}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openWorkspaceTab(activeItem.tab)}
                  className={`cursor-pointer w-full sm:w-auto min-h-[44px] h-10 px-5 rounded-full bg-[#172554] active:scale-[0.985] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                    canHover ? "hover:bg-[#5B3CC5]" : ""
                  }`}
                >
                  <span>
                    {ar ? "افتح في مساحة العمل" : "Open in workspace"}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100 shrink-0" />
                </button>
              </div>
            </motion.div>
          </ScrollFade>
        </div>
      </div>
    </section>
  );
}
