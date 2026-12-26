"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ComputedMetrics } from "@/types/tijriva";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { useCanHover } from "@/lib/useMediaCapabilities";

interface OverviewChartsProps {
  metrics: ComputedMetrics;
}

const PIE_COLORS = ["#5B3CC5", "#356DAA", "#0B7A70", "#C88A2E"] as const;

export function OverviewCharts({ metrics }: OverviewChartsProps) {
  const { lang, setActiveTab } = useTijrivaStore();
  const ar = lang === "ar";
  const canHover = useCanHover();
  const [seasonView, setSeasonView] = useState<"season" | "month">("season");
  const [activePieIdx, setActivePieIdx] = useState<number | null>(null);

  const showNet = metrics.hasOperatingExpenses && metrics.netProfit !== null;
  const overallMargin = metrics.marginPct ?? metrics.grossMarginPct ?? 0;
  const profitSeriesLabel = showNet
    ? ar
      ? "صافي الربح"
      : "Net profit"
    : ar
      ? "مجمل الربح"
      : "Gross profit";
  const marginSeriesLabel = showNet
    ? ar
      ? "هامش التشغيل"
      : "Operating margin"
    : ar
      ? "مجمل الهامش"
      : "Gross margin";

  const topProducts = useMemo(
    () =>
      [...metrics.products]
        .filter((p) => p.costKnownAll !== false || p.profit !== 0)
        .sort((a, b) => b.margin - a.margin)
        .slice(0, 4),
    [metrics.products]
  );

  // Derive pie data deterministically from active products
  const pieData = useMemo(
    () =>
      topProducts.map((p, idx) => ({
        name: p.product,
        value: p.margin,
        revenue: p.revenue,
        profit: p.profit,
        color: p.margin < 15 ? "#C88A2E" : (PIE_COLORS[idx] ?? "#5B3CC5"),
      })),
    [topProducts]
  );

  // Derive seasonal sales bars strictly by summing active metrics.months rows
  const seasonalBars = useMemo(() => {
    const buckets: {
      key: string;
      label_en: string;
      label_ar: string;
      revenue: number;
      netProfit: number;
      monthsCount: number;
    }[] = [
      {
        key: "winter",
        label_en: "Winter (Jan–Feb)",
        label_ar: "الشتاء (يناير–فبراير)",
        revenue: 0,
        netProfit: 0,
        monthsCount: 0,
      },
      {
        key: "ramadan",
        label_en: "Ramadan (Mar)",
        label_ar: "رمضان (مارس)",
        revenue: 0,
        netProfit: 0,
        monthsCount: 0,
      },
      {
        key: "spring",
        label_en: "Eid & Spring (Apr–May)",
        label_ar: "العيد والربيع (أبريل–مايو)",
        revenue: 0,
        netProfit: 0,
        monthsCount: 0,
      },
      {
        key: "summer",
        label_en: "Summer (Jun–Aug)",
        label_ar: "الصيف (يونيو–أغسطس)",
        revenue: 0,
        netProfit: 0,
        monthsCount: 0,
      },
    ];

    metrics.months.forEach((m) => {
      const mm = Number(m.month.slice(5, 7));
      const target =
        mm === 3
          ? buckets[1]
          : mm === 4 || mm === 5
            ? buckets[2]
            : mm >= 6 && mm <= 8
              ? buckets[3]
              : buckets[0];
      target.revenue += m.revenue;
      target.netProfit += m.netProfit;
      target.monthsCount += 1;
    });

    const populated = buckets.filter((b) => b.monthsCount > 0);
    return populated.length > 0 ? populated : buckets;
  }, [metrics.months]);

  // Margin % trend line computed strictly from active months
  const marginTrend = useMemo(
    () =>
      metrics.months.map((m) => ({
        label_en: m.label_en,
        label_ar: m.label_ar,
        marginPct:
          m.revenue > 0 ? Number(((m.netProfit / m.revenue) * 100).toFixed(1)) : 0,
        netProfit: m.netProfit,
      })),
    [metrics.months]
  );

  const peakMonth = useMemo(() => {
    if (metrics.months.length === 0) return null;
    return metrics.months.reduce((best, cur) =>
      cur.netProfit > best.netProfit ? cur : best
    );
  }, [metrics.months]);

  const focusedSlice =
    activePieIdx !== null ? (pieData[activePieIdx] ?? null) : null;

  return (
    <div className="space-y-5">
      {/* Row 1: Monthly Performance (Area/Line ~62%) + Product Margins (Pie/Donut ~38%) */}
      <div className="grid lg:grid-cols-[1.63fr_1fr] gap-5">
        {/* Left: Monthly performance dual line/area chart */}
        <div className="bg-white rounded-[14px] p-4 sm:p-6 border border-[#D9DCEB]">
          <div className="flex items-baseline justify-between gap-3 mb-4 sm:mb-5">
            <h3 className="text-base sm:text-xl font-bold tracking-[-0.015em] text-[#172554]">
              {ar ? "الأداء الشهري" : "Monthly performance"}
            </h3>
            <span className="font-num text-xs text-[#172554]/55">
              {metrics.dateRange}
            </span>
          </div>

          <div className="relative h-[220px] sm:h-[248px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={metrics.months}
                margin={{
                  top: 14,
                  right: ar ? 8 : 14,
                  left: ar ? 14 : 2,
                  bottom: 2,
                }}
              >
                <defs>
                  <linearGradient
                    id="tijrivaSalesFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#5B3CC5" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#5B3CC5" stopOpacity={0.03} />
                  </linearGradient>
                  <linearGradient
                    id="tijrivaProfitFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#0B7A70" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#0B7A70" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="#E8EAF2"
                  strokeWidth={1}
                  vertical={false}
                />
                <XAxis
                  dataKey={ar ? "label_ar" : "label_en"}
                  reversed={ar}
                  tick={{ fill: "#172554", fontSize: 12 }}
                  axisLine={{ stroke: "#C9CEDF" }}
                  tickLine={false}
                  dy={8}
                />
                <YAxis
                  orientation={ar ? "right" : "left"}
                  tick={{ fill: "#475569", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                  }
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#172554",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: "10px",
                    color: "#fff",
                    fontSize: "12px",
                    textAlign: ar ? "right" : "left",
                  }}
                  itemStyle={{ color: "#E2E8F0" }}
                  formatter={(value, name) => [
                    `SAR ${Number(value ?? 0).toLocaleString("en-US")}`,
                    String(name ?? ""),
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name={ar ? "المبيعات" : "Sales"}
                  stroke="#5B3CC5"
                  strokeWidth={2}
                  fill="url(#tijrivaSalesFill)"
                  dot={{
                    r: 3.5,
                    fill: "#FFFFFF",
                    stroke: "#5B3CC5",
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: "#5B3CC5",
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="netProfit"
                  name={profitSeriesLabel}
                  stroke="#0B7A70"
                  strokeWidth={2}
                  fill="url(#tijrivaProfitFill)"
                  dot={{
                    r: 3.5,
                    fill: "#FFFFFF",
                    stroke: "#0B7A70",
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: "#0B7A70",
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex items-center justify-center gap-6 text-xs font-medium text-[#172554]">
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center" aria-hidden="true">
                <span className="w-2.5 h-[2px] bg-[#5B3CC5]" />
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[#5B3CC5] bg-white -mx-0.5" />
                <span className="w-2.5 h-[2px] bg-[#5B3CC5]" />
              </span>
              <span>{ar ? "المبيعات" : "Sales"}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-flex items-center" aria-hidden="true">
                <span className="w-2.5 h-[2px] bg-[#0B7A70]" />
                <span className="w-2.5 h-2.5 rounded-full border-2 border-[#0B7A70] bg-white -mx-0.5" />
                <span className="w-2.5 h-[2px] bg-[#0B7A70]" />
              </span>
              <span>{profitSeriesLabel}</span>
            </span>
          </div>
        </div>

        {/* Right: Product margins Pie / Donut Chart */}
        <div className="bg-white rounded-[14px] p-4 sm:p-6 border border-[#D9DCEB] flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <h3 className="text-base sm:text-xl font-bold tracking-[-0.015em] text-[#172554]">
              {ar ? "هوامش المنتجات" : "Product margins"}
            </h3>
            <button
              type="button"
              onClick={() => setActiveTab("products")}
              className="cursor-pointer min-h-[36px] px-2 text-xs font-semibold text-[#5B3CC5] hover:text-[#172554] transition-colors rounded"
            >
              {ar ? "الجدول" : "All items"}
            </button>
          </div>

          {/* Donut Chart with Centered Readout */}
          <div className="relative h-[188px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  onMouseEnter={(_, idx) => canHover && setActivePieIdx(idx)}
                  onMouseLeave={() => canHover && setActivePieIdx(null)}
                  onClick={(_, idx) =>
                    setActivePieIdx((cur) => (cur === idx ? null : idx))
                  }
                  className="cursor-pointer outline-none"
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#172554",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: "10px",
                    color: "#fff",
                    fontSize: "12px",
                    textAlign: ar ? "right" : "left",
                  }}
                  itemStyle={{ color: "#E2E8F0" }}
                  formatter={(value, _name, item) => [
                    `${Number(value ?? 0)}% · SAR ${Number(
                      item?.payload?.revenue ?? 0
                    ).toLocaleString("en-US")}`,
                    String(item?.payload?.name ?? ""),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Live Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="font-num text-2xl font-bold text-[#172554] leading-none">
                {focusedSlice
                  ? `${focusedSlice.value}%`
                  : `${overallMargin.toFixed(1)}%`}
              </span>
              <span className="text-[11px] font-medium text-[#172554]/60 mt-1 max-w-[96px] truncate">
                {focusedSlice
                  ? focusedSlice.name
                  : showNet
                    ? ar
                      ? "متوسط الهامش"
                      : "Operating"
                    : ar
                      ? "مجمل الهامش"
                      : "Gross"}
              </span>
            </div>
          </div>

          {/* Crisp Interactive Legend (Tap focuses slice on touch; All items opens table) */}
          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#E8EAF2]">
            {pieData.map((entry, idx) => {
              const focused = activePieIdx === idx;
              return (
                <button
                  key={entry.name}
                  type="button"
                  onMouseEnter={() => canHover && setActivePieIdx(idx)}
                  onMouseLeave={() => canHover && setActivePieIdx(null)}
                  onClick={() =>
                    setActivePieIdx((cur) => (cur === idx ? null : idx))
                  }
                  className={`cursor-pointer min-h-[38px] px-2 py-1 rounded-lg flex items-center justify-between gap-2 text-start group transition-colors ${
                    focused ? "bg-[#5B3CC5]/10" : "active:bg-[#F6F7FB]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-xs font-medium text-[#172554] truncate">
                      {entry.name}
                    </span>
                  </span>
                  <span className="font-num text-xs font-semibold text-[#172554] shrink-0">
                    {entry.value}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Sales Across Seasons (Bar Graph ~62%) + Operating Margin Trend (Line Card ~38%) */}
      <div className="grid lg:grid-cols-[1.63fr_1fr] gap-5">
        {/* Left: Sales across seasons Bar Graph */}
        <div className="bg-white rounded-[14px] p-4 sm:p-6 border border-[#D9DCEB]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 sm:mb-5">
            <div>
              <h3 className="text-base sm:text-xl font-bold tracking-[-0.015em] text-[#172554]">
                {ar ? "المبيعات عبر المواسم" : "Sales across seasons"}
              </h3>
              <p className="text-xs text-[#172554]/60 mt-0.5">
                {ar
                  ? "إجمالي المبيعات وصافي الربح مجمّعة من الصفوف النشطة"
                  : "Revenue and net profit grouped from active monthly rows"}
              </p>
            </div>

            <div className="inline-flex items-center rounded-lg border border-[#D9DCEB] bg-[#FAF9F6] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSeasonView("season")}
                className={`cursor-pointer min-h-[36px] px-3 py-1 rounded-md transition-colors ${
                  seasonView === "season"
                    ? "bg-[#172554] text-white"
                    : "text-[#172554]/70 hover:text-[#172554]"
                }`}
              >
                {ar ? "بالموسم" : "By season"}
              </button>
              <button
                type="button"
                onClick={() => setSeasonView("month")}
                className={`cursor-pointer min-h-[36px] px-3 py-1 rounded-md transition-colors ${
                  seasonView === "month"
                    ? "bg-[#172554] text-white"
                    : "text-[#172554]/70 hover:text-[#172554]"
                }`}
              >
                {ar ? "بالشهر" : "By month"}
              </button>
            </div>
          </div>

          <div className="relative h-[210px] sm:h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={seasonView === "season" ? seasonalBars : metrics.months}
                margin={{
                  top: 12,
                  right: ar ? 8 : 12,
                  left: ar ? 12 : 2,
                  bottom: 2,
                }}
                barGap={6}
              >
                <CartesianGrid
                  stroke="#E8EAF2"
                  strokeWidth={1}
                  vertical={false}
                />
                <XAxis
                  dataKey={ar ? "label_ar" : "label_en"}
                  reversed={ar}
                  tick={{ fill: "#172554", fontSize: 11.5 }}
                  axisLine={{ stroke: "#C9CEDF" }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  orientation={ar ? "right" : "left"}
                  tick={{ fill: "#475569", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)
                  }
                />
                <Tooltip
                  cursor={{ fill: "#F6F7FB" }}
                  contentStyle={{
                    backgroundColor: "#172554",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: "10px",
                    color: "#fff",
                    fontSize: "12px",
                    textAlign: ar ? "right" : "left",
                  }}
                  itemStyle={{ color: "#E2E8F0" }}
                  formatter={(value, name) => [
                    `SAR ${Number(value ?? 0).toLocaleString("en-US")}`,
                    String(name ?? ""),
                  ]}
                />
                <Bar
                  dataKey="revenue"
                  name={ar ? "المبيعات" : "Sales"}
                  fill="#5B3CC5"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={seasonView === "season" ? 44 : 26}
                />
                <Bar
                  dataKey="netProfit"
                  name={profitSeriesLabel}
                  fill="#0B7A70"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={seasonView === "season" ? 44 : 26}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex items-center justify-center gap-6 text-xs font-medium text-[#172554]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#5B3CC5]" />
              <span>{ar ? "المبيعات" : "Sales"}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#0B7A70]" />
              <span>{profitSeriesLabel}</span>
            </span>
          </div>
        </div>

        {/* Right: Profit Margin Line Card */}
        <div className="bg-white rounded-[14px] p-4 sm:p-6 border border-[#D9DCEB] flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0B7A70]">
              {ar ? "اتجاه الهامش" : "MARGIN LINE"}
            </p>
            <div className="flex items-baseline justify-between gap-2 mt-1.5">
              <h3 className="text-lg sm:text-xl font-bold tracking-[-0.015em] text-[#172554]">
                {marginSeriesLabel}
              </h3>
              <span className="font-num text-xl font-bold text-[#0B7A70]">
                {overallMargin.toFixed(1)}%
              </span>
            </div>
            {peakMonth && (
              <p className="text-xs text-[#172554]/60 mt-1">
                {showNet
                  ? ar
                    ? "أعلى شهر صافي ربح:"
                    : "Peak net profit:"
                  : ar
                    ? "أعلى شهر مجمل ربح:"
                    : "Peak gross profit:"}{" "}
                <span className="font-semibold text-[#172554]">
                  {ar ? peakMonth.label_ar : peakMonth.label_en}
                </span>{" "}
                ·{" "}
                <span className="font-num text-[#172554]">
                  SAR {peakMonth.netProfit.toLocaleString("en-US")}
                </span>
              </p>
            )}
          </div>

          <div className="relative h-[168px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={marginTrend}
                margin={{
                  top: 12,
                  right: ar ? 8 : 12,
                  left: ar ? 12 : 4,
                  bottom: 0,
                }}
              >
                <CartesianGrid
                  stroke="#E8EAF2"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey={ar ? "label_ar" : "label_en"}
                  reversed={ar}
                  tick={{ fill: "#475569", fontSize: 11 }}
                  axisLine={{ stroke: "#C9CEDF" }}
                  tickLine={false}
                  dy={6}
                />
                <YAxis
                  orientation={ar ? "right" : "left"}
                  tick={{ fill: "#475569", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  domain={["dataMin - 2", "dataMax + 2"]}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#172554",
                    border: "1px solid rgba(255,255,255,0.14)",
                    borderRadius: "10px",
                    color: "#fff",
                    fontSize: "12px",
                    textAlign: ar ? "right" : "left",
                  }}
                  itemStyle={{ color: "#E2E8F0" }}
                  formatter={(value) => [
                    `${Number(value ?? 0).toFixed(1)}%`,
                    marginSeriesLabel,
                  ]}
                />
                <Line
                  type="monotone"
                  dataKey="marginPct"
                  name={marginSeriesLabel}
                  stroke="#0B7A70"
                  strokeWidth={2.5}
                  dot={{
                    r: 3.5,
                    fill: "#FFFFFF",
                    stroke: "#0B7A70",
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 5.5,
                    fill: "#0B7A70",
                    stroke: "#FFFFFF",
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

interface MarginTableProps {
  metrics: ComputedMetrics;
}

export function MarginTable({ metrics }: MarginTableProps) {
  const lang = useTijrivaStore((s) => s.lang);
  const ar = lang === "ar";
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"margin_desc" | "margin_asc" | "rev_desc">(
    "margin_desc"
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = metrics.products.filter(
      (p) =>
        p.product.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
    if (sort === "margin_desc") {
      return [...list].sort((a, b) => b.margin - a.margin);
    }
    if (sort === "margin_asc") {
      return [...list].sort((a, b) => a.margin - b.margin);
    }
    return [...list].sort((a, b) => b.revenue - a.revenue);
  }, [metrics.products, search, sort]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? "ابحث عن منتج أو فئة..." : "Filter products..."}
            aria-label={ar ? "ابحث عن منتج" : "Filter products"}
            className="w-full min-h-[44px] h-11 ps-9 pe-3 py-2 rounded-xl border border-[#D9DCEB] bg-white text-xs sm:text-sm text-[#172554] focus:outline-none focus:ring-2 focus:ring-[#5B3CC5]/30"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <select
            value={sort}
            onChange={(e) =>
              setSort(
                e.target.value as "margin_desc" | "margin_asc" | "rev_desc"
              )
            }
            aria-label={ar ? "ترتيب المنتجات" : "Sort products"}
            className="min-h-[44px] h-11 px-3.5 py-2 rounded-xl border border-[#D9DCEB] bg-white text-xs font-medium text-[#172554]"
          >
            <option value="margin_desc">
              {ar ? "الهامش: الأعلى ← الأقل" : "Margin: High → Low"}
            </option>
            <option value="margin_asc">
              {ar ? "الهامش: الأقل ← الأعلى" : "Margin: Low → High"}
            </option>
            <option value="rev_desc">
              {ar ? "المبيعات: الأعلى ← الأقل" : "Revenue: High → Low"}
            </option>
          </select>
          <span className="md:hidden text-[11px] font-medium text-slate-500 whitespace-nowrap">
            {ar ? "مرّر الجدول ↔" : "Swipe table ↔"}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-[#D9DCEB] overflow-x-auto [-webkit-overflow-scrolling:touch]">
        <table className="w-full min-w-[620px] text-start text-xs sm:text-sm">
          <thead className="bg-[#172554] text-white text-xs">
            <tr>
              <th className="py-3 px-4 text-start font-semibold">
                {ar ? "المنتج" : "Product"}
              </th>
              <th className="py-3 px-4 text-start font-semibold">
                {ar ? "الفئة" : "Category"}
              </th>
              <th className="py-3 px-4 text-end font-semibold">
                {ar ? "الكمية" : "Units"}
              </th>
              <th className="py-3 px-4 text-end font-semibold">
                {ar ? "المبيعات" : "Sales (SAR)"}
              </th>
              <th className="py-3 px-4 text-end font-semibold">
                {ar ? "التكلفة" : "Cost (SAR)"}
              </th>
              <th className="py-3 px-4 text-end font-semibold">
                {ar ? "الربح" : "Profit (SAR)"}
              </th>
              <th className="py-3 px-4 text-end font-semibold">
                {ar ? "الهامش" : "Margin"}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D9DCEB]">
            {filtered.map((p) => {
              const pill =
                p.margin >= 30
                  ? "bg-[#0F9D91]/12 text-[#0B7A70]"
                  : p.margin >= 18
                    ? "bg-[#5B3CC5]/12 text-[#5B3CC5]"
                    : "bg-[#E5364B]/12 text-[#C2273B]";
              return (
                <tr
                  key={p.product}
                  className="hover:bg-[#F6F7FB] transition-colors"
                >
                  <td className="py-3 px-4 font-semibold text-[#172554]">
                    {p.product}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">
                    {p.category}
                  </td>
                  <td className="py-3 px-4 text-end font-num">
                    {p.quantity.toLocaleString("en-US")}
                  </td>
                  <td className="py-3 px-4 text-end font-num">
                    {p.revenue.toLocaleString("en-US")}
                  </td>
                  <td className="py-3 px-4 text-end font-num text-slate-600">
                    {p.cost.toLocaleString("en-US")}
                  </td>
                  <td className="py-3 px-4 text-end font-num font-semibold text-[#172554]">
                    {p.profit.toLocaleString("en-US")}
                  </td>
                  <td className="py-3 px-4 text-end">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-num text-xs font-semibold ${pill}`}
                    >
                      {p.margin}%
                    </span>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="py-8 text-center text-xs text-slate-500"
                >
                  {ar ? "لا توجد منتجات مطابقة." : "No matching products."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
