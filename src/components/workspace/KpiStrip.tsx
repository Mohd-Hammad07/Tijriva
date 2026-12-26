"use client";

import type { ComputedMetrics } from "@/types/tijriva";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

interface KpiStripProps {
  metrics: ComputedMetrics;
}

export function KpiStrip({ metrics }: KpiStripProps) {
  const { lang, isSample } = useTijrivaStore();
  const ar = lang === "ar";
  const ins = metrics.insights;

  const showNetAsHero = isSample || (metrics.hasOperatingExpenses && metrics.netProfit !== null);
  const heroLabel = showNetAsHero
    ? ar
      ? "صافي الربح"
      : "Net profit"
    : metrics.grossProfit !== null
      ? ar
        ? "مجمل الربح (حيث تتوفر التكلفة)"
        : "Gross profit (known-cost sales)"
      : ar
        ? "إجمالي المبيعات"
        : "Total sales";

  const heroValue = showNetAsHero
    ? metrics.netProfit ?? 0
    : metrics.grossProfit !== null
      ? metrics.grossProfit
      : metrics.totalRevenue;

  const marginRow = isSample
    ? {
        label: ar ? "هامش التشغيل" : "Operating margin",
        valueText: `${(metrics.marginPct ?? 0).toFixed(1)}%`,
      }
    : showNetAsHero
      ? {
          label: ar ? "صافي الهامش" : "Net margin",
          valueText:
            metrics.marginPct !== null ? `${metrics.marginPct.toFixed(1)}%` : "—",
        }
      : {
          label: ar ? "مجمل الهامش" : "Gross margin",
          valueText:
            metrics.grossMarginPct !== null
              ? `${metrics.grossMarginPct.toFixed(1)}%`
              : ar
                ? "غير متاح"
                : "Unavailable",
        };

  const thirdRow = isSample
    ? {
        label: ar ? "نقطة التعادل الشهرية" : "Monthly break-even",
        prefix: "SAR ",
        num: metrics.breakEvenMonthly,
        suffix: "",
        staticText: null as string | null,
      }
    : {
        label: ar ? "صافي الربح" : "Net profit",
        prefix: "",
        num: metrics.netProfit ?? 0,
        suffix: "",
        staticText:
          metrics.netProfit !== null
            ? null
            : ar
              ? "غير متاح (لا توجد مصاريف تشغيلية)"
              : "Unavailable (no OpEx)",
      };

  return (
    <div className="relative overflow-hidden rounded-[14px] bg-[#172554] text-white px-7 py-7 sm:px-10 sm:py-8">
      {/* Subtle engraved contour lines restricted strictly to the trailing edge */}
      <svg
        viewBox="0 0 280 200"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-0 h-full w-[260px] opacity-[0.14] rtl:-scale-x-100"
        preserveAspectRatio="xMaxYMid slice"
      >
        <path
          d="M280 20 C210 38, 178 96, 165 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
        <path
          d="M280 48 C220 66, 194 114, 184 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
        <path
          d="M280 78 C232 94, 212 132, 204 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
        <path
          d="M280 110 C244 124, 228 152, 224 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
        <path
          d="M280 144 C256 154, 246 174, 244 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
        <path
          d="M280 -8 C196 18, 160 84, 146 200"
          stroke="#CAD3EA"
          strokeWidth="1"
        />
      </svg>

      <div className="relative z-10 grid md:grid-cols-12 gap-7 md:gap-8 items-center">
        {/* Left Half: Hero KPI */}
        <div className="md:col-span-6 space-y-2">
          <p className="text-sm sm:text-base font-semibold text-white/90">
            {heroLabel}
          </p>
          <p className="font-num text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-[-0.03em] leading-none text-white">
            <span className="me-2.5">SAR</span>
            <AnimatedNumber value={heroValue} decimals={0} />
          </p>
          {!isSample && ins.unknownCostRows > 0 && metrics.grossProfit !== null && (
            <p className="text-xs text-[#CAD3EA]">
              {ar
                ? `يغطي مبيعات ${ins.knownCostRevenue.toLocaleString("en-US")} ريال بتكلفة معروفة (${ins.unknownCostRows} صف بدون تكلفة)`
                : `Covers SAR ${ins.knownCostRevenue.toLocaleString("en-US")} in known-cost sales (${ins.unknownCostRows} row blank cost)`}
            </p>
          )}
        </div>

        {/* Right Half: Three Quieter Metrics with Hairlines */}
        <div className="md:col-span-6 md:border-s md:border-white/25 md:ps-8 divide-y divide-white/20">
          <div className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4">
            <span className="text-sm text-[#CAD3EA]">
              {ar ? "إجمالي المبيعات" : "Total sales"}
            </span>
            <span className="font-num text-base sm:text-lg font-bold text-white whitespace-nowrap">
              <span>SAR </span>
              <AnimatedNumber value={metrics.totalRevenue} decimals={0} />
            </span>
          </div>

          <div className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4">
            <span className="text-sm text-[#CAD3EA]">{marginRow.label}</span>
            <span className="font-num text-base sm:text-lg font-bold text-white whitespace-nowrap">
              {marginRow.valueText}
            </span>
          </div>

          <div className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-4">
            <span className="text-sm text-[#CAD3EA]">{thirdRow.label}</span>
            <span className="font-num text-sm sm:text-base font-bold text-white whitespace-nowrap text-end">
              {thirdRow.staticText ? (
                <span className="font-sans font-medium text-[#CAD3EA]">
                  {thirdRow.staticText}
                </span>
              ) : (
                <>
                  {thirdRow.prefix}
                  <AnimatedNumber
                    value={thirdRow.num}
                    decimals={0}
                    suffix={thirdRow.suffix}
                  />
                </>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
