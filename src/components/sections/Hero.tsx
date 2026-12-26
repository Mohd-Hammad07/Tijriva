"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useScroll,
  useTransform,
} from "framer-motion";
import { ArrowDown, ArrowUpRight, Upload } from "lucide-react";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { AmbientVideo } from "@/components/ui/AmbientVideo";
import { EDITORIAL_EASE } from "@/components/ui/MotionPrimitives";
import {
  useDesktopPinnedScroll,
  useIsShortLandscape,
  useSafeReducedMotion,
} from "@/lib/useMediaCapabilities";

/**
 * Hero layout strategy:
 * - Desktop / wide fine-pointer viewports: full-bleed café footage matching the laptop aesthetic
 *   without any 135vh dead-scroll trap or premature opacity blanking.
 * - Mobile phones & portrait tablets: dedicated un-cropped 16:9 cinema stage above headline & CTAs
 *   so neither navbar, headline, nor buttons ever cover the café owner's face, laptop, or POS bar.
 * - Short landscape phone viewports (e.g. 844x390): balanced side-by-side split so CTAs never clip.
 */
export function Hero() {
  const { lang, setModal } = useTijrivaStore();
  const ar = lang === "ar";
  const heroRef = useRef<HTMLElement>(null);
  const prefersReducedMotion = useSafeReducedMotion();
  const isDesktopPin = useDesktopPinnedScroll();
  const isShortLandscape = useIsShortLandscape();
  const [isPortraitTabletOrSmaller, setIsPortraitTabletOrSmaller] =
    useState(true);

  useEffect(() => {
    const syncLayout = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Portrait viewports (including 1024x1366 iPad portrait) and < lg widths use the dedicated stage
      setIsPortraitTabletOrSmaller(w < 1024 || h > w);
    };
    syncLayout();
    window.addEventListener("resize", syncLayout, { passive: true });
    return () => window.removeEventListener("resize", syncLayout);
  }, []);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  // Gentle visual settle as user scrolls past hero on desktop (never blanks mid-viewport)
  const copyY = useTransform(scrollYProgress, [0, 0.85], [0, -24]);
  const copyOpacity = useTransform(scrollYProgress, [0.15, 0.92], [1, 0.25]);
  const useFullBleedDesktop = !isPortraitTabletOrSmaller && !isShortLandscape;
  const showStackedStage = isPortraitTabletOrSmaller && !isShortLandscape;

  return (
    <section
      ref={heroRef}
      className="relative bg-[#0B0F1A] text-white overflow-x-clip"
    >
      {/* MODE A: Phone & Portrait Tablet — Dedicated Un-cropped 16:9 Café Stage Above Copy */}
      {showStackedStage ? (
        <div className="pt-[78px] sm:pt-[86px] pb-7 sm:pb-10 px-4 sm:px-8 max-w-4xl mx-auto flex flex-col justify-between min-h-[100svh] gap-5 sm:gap-7">
          {/* Un-cropped 16:9 Video + Poster Stage (Zero Text/Navbar/Button Overlap on Face) */}
          <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden border border-white/12 bg-[#111729] shadow-[0_20px_50px_rgba(0,0,0,0.45)] shrink-0">
            <AmbientVideo
              posterSrc="/images/hero-cafe-poster.jpg"
              videoSrc="/videos/hero-cafe-loop.mp4"
              objectPosition="50% 25%"
              priority
              sizes="(max-width: 640px) 100vw, 90vw"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0B0F1A]/45 to-transparent"
            />
          </div>

          {/* Crisp Executive Copy & Reachable Full-Width / Balanced CTAs Below Video */}
          <div className="flex-1 flex flex-col justify-between gap-6 text-start">
            <div className="space-y-3.5 sm:space-y-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#CAD3EA]">
                {ar
                  ? "الرياض · ذكاء ربحية المقاهي والتجزئة"
                  : "RIYADH · CAFÉ & RETAIL INTELLIGENCE"}
              </p>

              <h1
                className={`font-bold text-white tracking-[-0.03em] text-balance ${
                  ar ? "leading-[1.22]" : "leading-[1.03]"
                }`}
                style={{ fontSize: "clamp(2rem, 7vw, 3.25rem)" }}
              >
                <span className="block">
                  {ar ? "مبيعات مبعثرة." : "Scattered POS."}
                </span>
                <span className="block text-[#F6F7FB] mt-0.5">
                  {ar ? "أرباحك واضحة." : "Profit made clear."}
                </span>
              </h1>

              <p className="text-sm sm:text-base text-white/85 max-w-xl leading-relaxed">
                {ar
                  ? "وحّد فودكس وExcel وفواتير الموردين في لوحة واحدة تحسب صافي الربح وهوامش الأصناف وتنبهك لارتفاع التكاليف مبكراً."
                  : "Unify Foodics, Excel, and supplier bills into verified net profit, item-level margins, and early cost alerts—traced to every receipt."}
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1.5">
                <a
                  href="#workspace"
                  className="cursor-pointer min-h-[46px] h-11 px-6 rounded-full bg-[#5B3CC5] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA]"
                >
                  <span>{ar ? "افتح مساحة العمل" : "Open Live Workspace"}</span>
                  <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => setModal("upload")}
                  className="cursor-pointer min-h-[46px] h-11 px-5 rounded-full border border-white/30 bg-[#172554]/70 active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA]"
                >
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>{ar ? "رفع POS / XLSX" : "Upload POS / XLSX"}</span>
                </button>
              </div>
            </div>

            {/* Bottom Trust Strip & Snapshot */}
            <div className="border-t border-white/15 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <span className="text-white/85 font-medium leading-relaxed">
                {ar
                  ? "فودكس · مرن · قيود · وافق · دفترة · Excel / CSV"
                  : "Built for Foodics · Marn · Qoyod · Wafeq · Daftra · Excel / CSV"}
              </span>

              <span className="self-start sm:self-auto text-xs font-bold px-3 py-1.5 rounded-full bg-[#172554]/90 border border-white/20 text-white inline-flex items-center gap-1.5">
                <span className="font-num">SAR 61,920</span>
                <span>{ar ? "صافي" : "net"}</span>
                <span aria-hidden="true">·</span>
                <span className="font-num text-[#2AB8AC]">15.0%</span>
              </span>
            </div>
          </div>
        </div>
      ) : isShortLandscape ? (
        /* MODE B: Short Landscape Phone / Tablet (e.g. 844x390) — Compact Split Viewport */
        <div className="pt-[72px] pb-4 px-5 sm:px-8 max-w-6xl mx-auto min-h-[100svh] flex items-center">
          <div className="w-full grid grid-cols-12 gap-5 items-center">
            <div className="col-span-6 space-y-2.5 text-start">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#CAD3EA]">
                {ar
                  ? "الرياض · ذكاء ربحية المقاهي"
                  : "RIYADH · CAFÉ INTELLIGENCE"}
              </p>
              <h1
                className={`font-bold text-white tracking-[-0.03em] ${
                  ar ? "leading-[1.18]" : "leading-[1.02]"
                }`}
                style={{ fontSize: "clamp(1.5rem, 3.2vw, 2.25rem)" }}
              >
                {ar
                  ? "مبيعات مبعثرة. أرباحك واضحة."
                  : "Scattered POS. Profit made clear."}
              </h1>
              <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
                {ar
                  ? "وحّد فودكس وExcel وفواتير الموردين في لوحة واحدة."
                  : "Unify Foodics, Excel, and supplier bills into verified net profit."}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href="#workspace"
                  className="cursor-pointer min-h-[40px] px-4 py-2 rounded-full bg-[#5B3CC5] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>{ar ? "مساحة العمل" : "Open Live Workspace"}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
                </a>
                <button
                  type="button"
                  onClick={() => setModal("upload")}
                  className="cursor-pointer min-h-[40px] px-3.5 py-2 rounded-full border border-white/30 bg-[#172554]/70 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{ar ? "رفع ملف" : "Upload POS"}</span>
                </button>
              </div>
            </div>

            <div className="col-span-6">
              <div className="relative w-full aspect-[16/9] max-h-[calc(100svh-100px)] rounded-xl overflow-hidden border border-white/15 bg-[#111729]">
                <AmbientVideo
                  posterSrc="/images/hero-cafe-poster.jpg"
                  videoSrc="/videos/hero-cafe-loop.mp4"
                  objectPosition="50% 25%"
                  priority
                  sizes="50vw"
                />
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* MODE C: Laptop & Desktop Landscape — Full-Bleed Café Video Reference Layout (Zero 135vh Dead Scroll) */
        <div className="relative min-h-[620px] h-[100svh] max-h-[960px] w-full overflow-hidden flex flex-col justify-between">
          <div className="absolute inset-0 pointer-events-none">
            <AmbientVideo
              posterSrc="/images/hero-cafe-poster.jpg"
              videoSrc="/videos/hero-cafe-loop.mp4"
              objectPosition="50% 22%"
              priority
              sizes="100vw"
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: ar
                  ? "linear-gradient(270deg, rgba(15, 23, 42, 0.62) 0%, rgba(15, 23, 42, 0.25) 45%, rgba(15, 23, 42, 0.10) 100%)"
                  : "linear-gradient(90deg, rgba(15, 23, 42, 0.62) 0%, rgba(15, 23, 42, 0.25) 45%, rgba(15, 23, 42, 0.10) 100%)",
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background:
                  "linear-gradient(180deg, rgba(15, 23, 42, 0.08) 0%, rgba(15, 23, 42, 0) 65%, rgba(15, 23, 42, 0.54) 100%)",
              }}
            />
          </div>

          <motion.div
            style={
              isDesktopPin && useFullBleedDesktop && !prefersReducedMotion
                ? { y: copyY, opacity: copyOpacity }
                : undefined
            }
            className="relative z-10 max-w-7xl mx-auto w-full flex-1 flex flex-col justify-between px-6 sm:px-10 lg:px-14 pt-28 sm:pt-32 pb-8"
          >
            {/* Narrower start-side editorial stack keeps owner face + laptop clear on 1024-1440px */}
            <div className="max-w-[470px] xl:max-w-[520px] text-start space-y-5 my-auto py-4">
              <motion.p
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.1, ease: EDITORIAL_EASE }}
                className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#CAD3EA]"
              >
                {ar
                  ? "الرياض · ذكاء ربحية المقاهي والتجزئة"
                  : "RIYADH · CAFÉ & RETAIL INTELLIGENCE"}
              </motion.p>

              <h1
                className={`font-bold text-white tracking-[-0.03em] text-balance drop-shadow-[0_2px_18px_rgba(15,23,42,0.45)] ${
                  ar ? "leading-[1.2]" : "leading-[0.98]"
                }`}
                style={{ fontSize: "clamp(2.4rem, 4.4vw, 3.85rem)" }}
              >
                <span className="block overflow-hidden py-1 -my-1">
                  <motion.span
                    initial={prefersReducedMotion ? false : { y: "100%" }}
                    animate={{ y: "0%" }}
                    transition={{
                      duration: 0.65,
                      delay: 0.16,
                      ease: EDITORIAL_EASE,
                    }}
                    className="block"
                  >
                    {ar ? "مبيعات مبعثرة." : "Scattered POS."}
                  </motion.span>
                </span>
                <span className="block overflow-hidden py-1 -my-1 mt-1">
                  <motion.span
                    initial={prefersReducedMotion ? false : { y: "100%" }}
                    animate={{ y: "0%" }}
                    transition={{
                      duration: 0.65,
                      delay: 0.24,
                      ease: EDITORIAL_EASE,
                    }}
                    className="block text-[#F6F7FB]"
                  >
                    {ar ? "أرباحك واضحة." : "Profit made clear."}
                  </motion.span>
                </span>
              </h1>

              <p className="text-sm sm:text-base text-white/90 max-w-md leading-relaxed drop-shadow-[0_1px_10px_rgba(15,23,42,0.45)]">
                {ar
                  ? "وحّد فودكس وExcel وفواتير الموردين في لوحة واحدة تحسب صافي الربح وهوامش الأصناف وتنبهك لارتفاع التكاليف مبكراً."
                  : "Unify Foodics, Excel, and supplier bills into verified net profit, item-level margins, and early cost alerts—traced to every receipt."}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a
                  href="#workspace"
                  className="cursor-pointer min-h-[44px] h-11 px-6 rounded-full bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA]"
                >
                  <span>{ar ? "افتح مساحة العمل" : "Open Live Workspace"}</span>
                  <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100" />
                </a>
                <button
                  type="button"
                  onClick={() => setModal("upload")}
                  className="cursor-pointer min-h-[44px] h-11 px-5 rounded-full border border-white/35 bg-[#172554]/55 hover:bg-[#172554]/80 backdrop-blur-sm text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CAD3EA]"
                >
                  <Upload className="w-4 h-4" />
                  <span>{ar ? "رفع POS / XLSX" : "Upload POS / XLSX"}</span>
                </button>
              </div>
            </div>

            <div className="border-t border-white/25 pt-4 flex flex-wrap items-center justify-between gap-4 text-xs">
              <span className="text-white/95 font-medium drop-shadow-[0_1px_6px_rgba(15,23,42,0.5)]">
                {ar
                  ? "فودكس · مرن · قيود · وافق · دفترة · Excel / CSV"
                  : "Built for Foodics · Marn · Qoyod · Wafeq · Daftra · Excel / CSV"}
              </span>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#172554]/85 border border-white/20 text-white inline-flex items-center gap-1.5">
                  <span className="font-num">SAR 61,920</span>
                  <span>{ar ? "صافي" : "net"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-num text-[#2AB8AC]">15.0%</span>
                </span>
                <a
                  href="#how-it-works"
                  className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white hover:text-[#CAD3EA] transition-colors"
                >
                  <span>{ar ? "مرّر" : "Scroll"}</span>
                  <ArrowDown className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </section>
  );
}
