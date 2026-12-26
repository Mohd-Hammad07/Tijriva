"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { LAUNCH_CONFIG } from "@/data/sampleCafeData";
import { NAV_ITEMS } from "@/lib/i18n";
import { downloadCsv, rowsToCsv } from "@/lib/posImport";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { TijrivaLogoMark } from "@/components/ui/TijrivaLogoMark";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import {
  EDITORIAL_EASE,
  MaskedReveal,
  ScrollFade,
} from "@/components/ui/MotionPrimitives";
import { useCanHover, useSafeReducedMotion } from "@/lib/useMediaCapabilities";

export function PricingFooter() {
  const {
    lang,
    toggleLang,
    billingCycle,
    setBillingCycle,
    setModal,
    rows,
    pushToast,
  } = useTijrivaStore();
  const ar = lang === "ar";
  const canHover = useCanHover();
  const prefersReducedMotion = useSafeReducedMotion();
  const [openMobileGroup, setOpenMobileGroup] = useState<
    "platform" | "connectors" | null
  >(null);

  const handleExport = () => {
    const csv = rowsToCsv(rows);
    downloadCsv(csv, `TIJRIVA-${new Date().toISOString().slice(0, 10)}.csv`);
    pushToast(ar ? "تم تصدير البيانات." : "CSV exported.", "teal");
  };

  const plans = [
    {
      id: "basic",
      name: ar ? "الأساسية" : "Basic",
      subhead: ar ? "مقاهي ومخابز الفرع الواحد" : "Single-branch cafés & bakeries",
      moSingle: 149,
      yrSingle: 119,
      moRange: null,
      yrRange: null,
      featured: false,
      feats: ar
        ? [
            "ذكاء المالية والمبيعات والمصروفات",
            "ترتيب ربحية كل منتج",
            "استيراد CSV/Excel مع فحص الجودة",
            "تقارير PDF/Excel وتصدير كامل",
          ]
        : [
            "Financial, Sales & Expense Intelligence",
            "Product Profitability ranking",
            "CSV/Excel import with quality checks",
            "PDF/Excel reports & full data export",
          ],
    },
    {
      id: "pro",
      name: ar ? "الاحترافية" : "Pro",
      subhead: ar
        ? "المقاهي متعددة الفروع (2–10)"
        : "Multi-branch cafés (2–10) & retail",
      moSingle: 299,
      yrSingle: 239,
      moRange: null,
      yrRange: null,
      featured: true,
      feats: ar
        ? [
            "كل ما في الباقة الأساسية",
            "تنبيهات سنتينل المبكرة للتكاليف",
            "تخطيط مواسم رمضان والعيد (30/14/7)",
            "المستشار الذكي (عربي وإنجليزي)",
          ]
        : [
            "Everything in Basic",
            "Sentinel early cost & margin alerts",
            "Ramadan & Eid planning (T-30/14/7)",
            "AI Business Advisor (AR/EN quota)",
          ],
    },
    {
      id: "intel",
      name: ar ? "المتقدمة" : "Intelligence",
      subhead: ar
        ? "السلاسل والامتيازات التجارية"
        : "Chains, franchises & retail groups",
      moSingle: 499,
      yrSingle: 399,
      moRange: "499–699",
      yrRange: "399–559",
      featured: false,
      feats: ar
        ? [
            "كل ما في الباقة الاحترافية",
            "ربط مباشر مع نقاط البيع (POS)",
            "محاكاة سيناريوهات الربحية والتسعير",
            "حدود أعلى للفروع والمستخدمين",
          ]
        : [
            "Everything in Pro",
            "Direct POS integration & onboarding",
            "Profitability scenario simulation",
            "Higher branch, user & Advisor limits",
          ],
    },
  ];

  return (
    <div className="bg-[#F6F7FB] text-[#172554]">
      {/* 1. SUBSCRIPTION CARDS */}
      <section
        id="start"
        className="scroll-mt-24 pt-14 sm:pt-20 lg:pt-24 pb-12 sm:pb-16 lg:pb-20 px-4 sm:px-6 lg:px-10 xl:px-12"
      >
        <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">
          <div className="text-center max-w-3xl mx-auto space-y-5">
            <MaskedReveal>
              <h2
                className={`font-semibold tracking-[-0.03em] text-[#172554] text-balance ${
                  ar ? "leading-[1.18]" : "leading-[1.04]"
                }`}
                style={{ fontSize: "clamp(1.95rem, 4vw, 3.35rem)" }}
              >
                {ar
                  ? "اختبر تيجريفا على مقهاك قبل أن تدفع ريالاً واحداً"
                  : "Run Tijriva on your café before you pay a riyal"}
              </h2>
            </MaskedReveal>

            {/* Clean Pill Billing Toggle */}
            <div
              role="group"
              aria-label={ar ? "دورة الفوترة" : "Billing cycle"}
              className="inline-flex items-center p-1 rounded-full bg-white border border-[#172554]/12 shadow-sm"
            >
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`cursor-pointer min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                  billingCycle === "monthly"
                    ? "bg-[#172554] text-white"
                    : "text-[#172554]/75 hover:text-[#172554]"
                }`}
              >
                {ar ? "شهري" : "Monthly"}
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={`cursor-pointer min-h-[40px] px-5 py-2 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] ${
                  billingCycle === "annual"
                    ? "bg-[#172554] text-white"
                    : "text-[#172554]/75 hover:text-[#172554]"
                }`}
              >
                <span>{ar ? "سنوي" : "Annual"}</span>
                <span className="text-[#0B7A70] font-num font-bold">-20%</span>
              </button>
            </div>
          </div>

          {/* 1 col phone (<768px) · 2+1 wide tablet (768-1023px) · 3 col desktop (1024px+) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 lg:gap-6 items-stretch">
            {plans.map((p, idx) => {
              const isPro = p.featured;
              const isAnnual = billingCycle === "annual";
              const priceDisplay = p.moRange
                ? isAnnual
                  ? p.yrRange
                  : p.moRange
                : null;
              const isWideTabletSpan = idx === 2;

              return (
                <ScrollFade
                  key={p.id}
                  delay={idx * 0.06}
                  className={`flex ${
                    isWideTabletSpan ? "md:col-span-2 lg:col-span-1" : ""
                  }`}
                >
                  <motion.div
                    whileHover={
                      canHover && !prefersReducedMotion ? { y: -4 } : undefined
                    }
                    transition={{ duration: 0.24, ease: EDITORIAL_EASE }}
                    className={`group/card w-full rounded-2xl p-5 sm:p-6 xl:p-7 flex flex-col justify-between transition-[border-color,box-shadow] duration-300 ${
                      isPro
                        ? "bg-gradient-to-b from-[#5B3CC5]/[0.04] via-white to-white border-2 border-[#5B3CC5] shadow-[0_14px_34px_rgba(91,60,197,0.12)]"
                        : `bg-white border border-[#172554]/14 shadow-[0_2px_12px_rgba(23,37,84,0.03)] ${
                            canHover
                              ? "hover:border-[#5B3CC5]/45 hover:shadow-[0_14px_34px_rgba(23,37,84,0.08)]"
                              : ""
                          }`
                    }`}
                  >
                    <div>
                      {/* Top Plan Identity Row (Fixed height for crisp baseline alignment) */}
                      <div className="flex items-center justify-between gap-2 min-h-[28px]">
                        <span
                          className={`text-xs font-bold uppercase tracking-[0.12em] ${
                            isPro ? "text-[#5B3CC5]" : "text-slate-500"
                          }`}
                        >
                          {p.name}
                        </span>
                        {isPro && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#5B3CC5] text-white text-[10px] font-bold uppercase tracking-[0.1em] whitespace-nowrap">
                            {ar ? "الأكثر اختياراً" : "MOST POPULAR"}
                          </span>
                        )}
                      </div>

                      {/* Dominant Price Block (Highest visual weight, billing period tucked cleanly on baseline) */}
                      <div className="mt-3.5 min-h-[46px] flex items-baseline flex-wrap gap-x-2 gap-y-1">
                        <span
                          dir="ltr"
                          style={{ unicodeBidi: "isolate" }}
                          className="font-num font-bold tracking-[-0.03em] text-[#172554] inline-flex items-baseline gap-1.5 whitespace-nowrap leading-none"
                        >
                          <span className="text-sm sm:text-base font-bold text-[#172554]/65">
                            SAR
                          </span>
                          <span
                            className="leading-none"
                            style={{
                              fontSize: p.moRange
                                ? "clamp(1.75rem, 2.35vw, 2.55rem)"
                                : "clamp(2.15rem, 2.8vw, 2.85rem)",
                            }}
                          >
                            {priceDisplay ? (
                              priceDisplay
                            ) : (
                              <AnimatedNumber
                                value={isAnnual ? p.yrSingle : p.moSingle}
                                duration={280}
                              />
                            )}
                          </span>
                        </span>
                        <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                          {ar ? "/ شهر" : "/ month"}
                        </span>
                      </div>

                      {/* Quiet Concise Descriptor (Equal min-height keeps feature start aligned side-by-side) */}
                      <h3 className="mt-2.5 pb-4 sm:pb-5 border-b border-[#172554]/10 text-xs sm:text-sm font-medium text-slate-600 leading-snug lg:min-h-[58px] xl:min-h-[52px]">
                        {p.subhead}
                      </h3>

                      {/* Ruled Feature List Starting at Uniform Top Offset */}
                      <ul
                        className={`pt-2 divide-y divide-[#172554]/8 text-xs sm:text-sm text-[#172554] ${
                          isWideTabletSpan
                            ? "md:grid md:grid-cols-2 md:gap-x-6 md:divide-y-0 lg:block lg:divide-y"
                            : ""
                        }`}
                      >
                        {p.feats.map((f) => (
                          <li
                            key={f}
                            className="py-2.5 sm:py-3 leading-snug flex items-start gap-2.5"
                          >
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isPro ? "text-[#5B3CC5]" : "text-[#0B7A70]"
                              }`}
                            />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Full-width on phones, aligned baseline across desktop/tablet */}
                    <button
                      type="button"
                      onClick={() => {
                        pushToast(
                          ar
                            ? `تم اختيار باقة ${p.name}`
                            : `Selected ${p.name} free trial`,
                          "teal"
                        );
                        setModal("upload");
                      }}
                      className={`group/btn cursor-pointer mt-6 sm:mt-7 w-full min-h-[46px] h-11 px-5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] focus-visible:ring-offset-2 ${
                        isPro
                          ? `bg-[#5B3CC5] text-white shadow-sm ${
                              canHover ? "hover:bg-[#4c2fb0]" : ""
                            }`
                          : `bg-white text-[#172554] border border-[#172554]/20 ${
                              canHover
                                ? "hover:bg-[#172554] hover:text-white hover:border-[#172554]"
                                : "active:bg-[#172554] active:text-white"
                            }`
                      }`}
                    >
                      <span>
                        {ar
                          ? `ابدأ تجربة ${LAUNCH_CONFIG.trialDays} يوماً`
                          : `Start ${LAUNCH_CONFIG.trialDays}-day trial`}
                      </span>
                      <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100 shrink-0 transition-transform duration-200 group-hover/btn:translate-x-0.5 rtl:group-hover/btn:-translate-x-0.5" />
                    </button>
                  </motion.div>
                </ScrollFade>
              );
            })}
          </div>

          <p className="text-xs text-slate-500 text-center max-w-2xl mx-auto leading-relaxed">
            {ar
              ? `ملاحظة: الأسعار ${LAUNCH_CONFIG.vatIncluded ? "شاملة" : "غير شاملة"} لضريبة القيمة المضافة (${LAUNCH_CONFIG.vatRatePct}%)، ومدة التجربة (${LAUNCH_CONFIG.trialDays} يوماً) ونسبة الخصم السنوي قابلة للضبط قبل الإطلاق.`
              : `Prices ${LAUNCH_CONFIG.vatIncluded ? "include" : "exclude"} ${LAUNCH_CONFIG.vatRatePct}% VAT; ${LAUNCH_CONFIG.trialDays}-day trial length and annual discount remain configurable prior to launch.`}
          </p>
        </div>
      </section>

      {/* 2 + 3. SEAMLESS INDIGO CTA-TO-FOOTER FINISH (Midnight Indigo #172554 + Violet Glow + Teal Accent) */}
      <div
        className="relative overflow-hidden text-white"
        style={{
          background:
            "linear-gradient(180deg, #172554 0%, #121D46 48%, #0B122E 100%)",
        }}
      >
        {/* Carefully Placed Violet (#5B3CC5) & Restrained Teal (#0F9D91) Glows Away From Dense Text */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: ar
              ? "radial-gradient(ellipse 56% 38% at 14% 10%, rgba(91, 60, 197, 0.34) 0%, transparent 70%), radial-gradient(ellipse 46% 34% at 88% 36%, rgba(15, 157, 145, 0.16) 0%, transparent 72%), radial-gradient(ellipse 55% 32% at 80% 88%, rgba(91, 60, 197, 0.24) 0%, transparent 74%)"
              : "radial-gradient(ellipse 56% 38% at 86% 10%, rgba(91, 60, 197, 0.34) 0%, transparent 70%), radial-gradient(ellipse 46% 34% at 12% 36%, rgba(15, 157, 145, 0.16) 0%, transparent 72%), radial-gradient(ellipse 55% 32% at 20% 88%, rgba(91, 60, 197, 0.24) 0%, transparent 74%)",
          }}
        />

        {/* Subtle Top Edge Hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
        />

        {/* 2. CLOSING CTA BAND */}
        <section className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 lg:pt-24 pb-14 sm:pb-16 lg:pb-20 text-center">
          <MaskedReveal>
            <h2
              className={`font-semibold tracking-tight text-white text-balance ${
                ar ? "leading-[1.18]" : "leading-[1.06]"
              }`}
              style={{ fontSize: "clamp(1.95rem, 4.4vw, 3.2rem)" }}
            >
              {ar
                ? "ضع ملف نقاط البيع. شاهد ما احتفظت به."
                : "Put your POS export in. See what you kept."}
            </h2>
          </MaskedReveal>
          <p className="mt-4 max-w-xl mx-auto text-sm sm:text-lg text-[#CAD3EA] leading-relaxed">
            {ar
              ? "ارفع تصدير فودكس أو Excel لترى صافي الربح وهوامش الأصناف وتنبيهات التكلفة في دقائق."
              : "Upload a Foodics or Excel sheet to trace true net profit, item margins, and cost alerts in minutes."}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 mt-8">
            <button
              type="button"
              onClick={() => setModal("upload")}
              className={`cursor-pointer w-full sm:w-auto min-h-[46px] h-11 px-6 rounded-full bg-white text-[#172554] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#172554] ${
                canHover ? "hover:bg-[#E7E9F8]" : ""
              }`}
            >
              <span>
                {ar ? "تحليل ملف POS الآن" : "Analyze POS export"}
              </span>
              <ArrowUpRight className="w-4 h-4 rtl:-scale-x-100 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => setModal("connector")}
              className={`cursor-pointer w-full sm:w-auto min-h-[46px] h-11 px-6 rounded-full bg-white/[0.08] border border-white/25 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#172554] ${
                canHover ? "hover:bg-white/[0.15] hover:border-white/40" : ""
              }`}
            >
              <Link2 className="w-4 h-4 text-[#2AB8AC] shrink-0" />
              <span>{ar ? "ربط نقاط البيع" : "Connect POS"}</span>
            </button>
          </div>
        </section>

        {/* 3. STRUCTURED ENTERPRISE FOOTER */}
        <footer className="relative z-10 border-t border-white/12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 pt-12 sm:pt-14 pb-28 sm:pb-24 lg:pb-20">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
              {/* Cols 1-5: Value Statement + PDPL Guarantee */}
              <div className="md:order-1 lg:order-1 lg:col-span-5 space-y-4">
                <p className="text-2xl lg:text-[28px] font-medium tracking-tight text-white leading-snug max-w-md">
                  {ar
                    ? "ذكاء الربحية جاهز قبل إغلاق الشهر."
                    : "Profit intelligence ready before month-end."}
                </p>
                <p className="text-sm text-[#CAD3EA] inline-flex items-start gap-2.5 leading-relaxed max-w-md">
                  <ShieldCheck className="w-4 h-4 text-[#2AB8AC] shrink-0 mt-1" />
                  <span>
                    {ar
                      ? "متوافق مع نظام حماية البيانات الشخصية السعودي (PDPL). بياناتك ملكك ويمكنك تصديرها في أي وقت."
                      : "Aligned with Saudi PDPL. You own your operational data and can export it at any time."}
                  </span>
                </p>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#CAD3EA]/75">
                  {ar ? "الرياض · المملكة العربية السعودية" : "Riyadh · KSA"}
                </p>
              </div>

              {/* Cols 6-7: PLATFORM */}
              <div className="md:order-3 lg:order-2 lg:col-span-2 border-t border-white/12 pt-4 md:border-t-0 md:pt-0">
                <button
                  type="button"
                  aria-expanded={openMobileGroup === "platform"}
                  onClick={() =>
                    setOpenMobileGroup((prev) =>
                      prev === "platform" ? null : "platform"
                    )
                  }
                  className="md:hidden cursor-pointer w-full min-h-[44px] flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CAD3EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded"
                >
                  <span>{ar ? "المنصة" : "PLATFORM"}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openMobileGroup === "platform" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <p className="hidden md:block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CAD3EA]/75 mb-4">
                  {ar ? "المنصة" : "PLATFORM"}
                </p>
                <ul
                  className={`${
                    openMobileGroup === "platform" ? "flex" : "hidden"
                  } md:flex flex-col gap-1 md:gap-2.5 pt-2 md:pt-0`}
                >
                  {NAV_ITEMS.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="min-h-[44px] md:min-h-0 flex items-center text-sm text-[#CAD3EA] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded-sm"
                      >
                        {ar ? item.ar : item.en}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Cols 8-9: CONNECTORS */}
              <div className="md:order-4 lg:order-3 lg:col-span-2 border-t border-white/12 pt-4 md:border-t-0 md:pt-0">
                <button
                  type="button"
                  aria-expanded={openMobileGroup === "connectors"}
                  onClick={() =>
                    setOpenMobileGroup((prev) =>
                      prev === "connectors" ? null : "connectors"
                    )
                  }
                  className="md:hidden cursor-pointer w-full min-h-[44px] flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CAD3EA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded"
                >
                  <span>{ar ? "التكاملات" : "CONNECTORS"}</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      openMobileGroup === "connectors" ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <p className="hidden md:block text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CAD3EA]/75 mb-4">
                  {ar ? "التكاملات" : "CONNECTORS"}
                </p>
                <div
                  className={`${
                    openMobileGroup === "connectors" ? "grid" : "hidden"
                  } md:grid grid-cols-2 md:flex md:flex-wrap lg:grid lg:grid-cols-2 gap-2 md:gap-1.5 pt-2 md:pt-0`}
                >
                  {[
                    "Foodics",
                    "Marn",
                    "Qoyod",
                    "Wafeq",
                    "Daftra",
                    "Odoo",
                    "Excel",
                    "Google Sheets",
                  ].map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setModal("connector")}
                      className={`cursor-pointer min-h-[44px] md:min-h-0 px-2.5 py-2 md:py-1.5 rounded-lg border border-white/15 bg-white/[0.05] hover:border-[#2AB8AC]/60 hover:bg-white/[0.1] text-xs font-medium text-white transition-colors text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] ${
                        name === "Google Sheets"
                          ? "col-span-2 lg:col-span-2 whitespace-nowrap"
                          : "whitespace-nowrap"
                      }`}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Cols 10-12: DATA CONTROL Card */}
              <div className="md:order-2 lg:order-4 lg:col-span-3">
                <div className="rounded-xl border border-white/14 bg-white/[0.05] backdrop-blur-sm p-4 space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#CAD3EA]/80">
                    {ar ? "التحكم بالبيانات" : "DATA CONTROL"}
                  </p>
                  <div className="flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={handleExport}
                      className="cursor-pointer min-h-[44px] h-11 md:h-9 px-3.5 rounded-lg border border-white/20 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#2AB8AC] shrink-0" />
                      <span>
                        {ar ? "تصدير " : "Export "}
                        <span dir="ltr" style={{ unicodeBidi: "isolate" }}>
                          CSV
                        </span>
                      </span>
                    </button>

                    <div
                      role="group"
                      aria-label={ar ? "تبديل اللغة" : "Language selector"}
                      className="grid grid-cols-2 rounded-lg border border-white/15 bg-[#0B122E]/70 p-0.5"
                    >
                      <button
                        type="button"
                        lang="en"
                        dir="ltr"
                        onClick={() => {
                          if (ar) toggleLang();
                        }}
                        className={`cursor-pointer min-h-[40px] md:min-h-[34px] rounded-md text-xs font-sans font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] ${
                          !ar
                            ? "bg-white text-[#172554]"
                            : "text-[#CAD3EA] hover:text-white"
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        lang="ar"
                        dir="rtl"
                        onClick={() => {
                          if (!ar) toggleLang();
                        }}
                        className={`cursor-pointer min-h-[40px] md:min-h-[34px] rounded-md text-xs font-arabic font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] ${
                          ar
                            ? "bg-white text-[#172554]"
                            : "text-[#CAD3EA] hover:text-white"
                        }`}
                      >
                        العربية
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 1px Divider + Fluid Brand Lockup Band */}
            <div className="border-t border-white/12 mt-10 sm:mt-12 mb-7 sm:mb-8" />

            <div className="flex items-center gap-3.5 sm:gap-5 py-1">
              <div className="w-12 h-12 sm:w-14 sm:h-14 lg:w-16 lg:h-16 rounded-2xl bg-white border border-white/20 shadow-sm flex items-center justify-center shrink-0">
                <TijrivaLogoMark size={36} />
              </div>
              <span
                dir={ar ? "rtl" : "ltr"}
                style={{
                  fontSize: "clamp(2.15rem, 6.2vw, 5rem)",
                  unicodeBidi: "isolate",
                }}
                className="font-bold tracking-[-0.04em] leading-none text-white select-none"
              >
                {ar ? "تيجريفا®" : "Tijriva"}
              </span>
            </div>

            {/* Legal Bar */}
            <div className="pt-7 mt-7 border-t border-white/12 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#CAD3EA]/80">
              <span className="font-num">© 2026 Tijriva · Riyadh</span>
              <div className="flex flex-wrap items-center gap-5 sm:gap-6">
                <a
                  href="#philosophy"
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded-sm"
                >
                  {ar ? "الخصوصية PDPL" : "PDPL"}
                </a>
                <a
                  href="#how-it-works"
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded-sm"
                >
                  {ar ? "الأمان" : "Security"}
                </a>
                <a
                  href="#top"
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center text-white hover:text-[#2AB8AC] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2AB8AC] rounded-sm"
                >
                  {ar ? "العودة للأعلى ↑" : "Back to top ↑"}
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
