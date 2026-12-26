"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SEASONAL_CURVE } from "@/data/sampleCafeData";
import { useTijrivaStore } from "@/store/useTijrivaStore";

const CHECKLIST = [
  {
    key: "d30" as const,
    badge: "T-30d",
    en: "Lock dairy & bean suppliers",
    ar: "تثبيت كميات موردي الحليب والبن",
  },
  {
    key: "d14" as const,
    badge: "T-14d",
    en: "Iftar–Suhoor shift schedule",
    ar: "اعتماد مناوبات الإفطار والسحور",
  },
  {
    key: "d7" as const,
    badge: "T-7d",
    en: "Eid bundles & 10-day stock",
    ar: "باقات العيد ومخزون 10 أيام",
  },
];

export function SeasonalPlanner() {
  const { lang, seasonalChecks, toggleSeasonCheck } = useTijrivaStore();
  const ar = lang === "ar";
  const doneCount = Object.values(seasonalChecks).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#D9DCEB] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-bold text-[#172554]">
            {ar
              ? "قائمة جاهزية رمضان والعيد"
              : "Ramadan & Eid Readiness Milestones"}
          </h4>
          <span className="px-2.5 py-0.5 rounded bg-[#F6F7FB] border border-[#D9DCEB] text-[11px] font-num font-semibold text-[#172554]">
            {doneCount}/3 {ar ? "مكتمل" : "ready"}
          </span>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {CHECKLIST.map((it) => {
            const checked = !!seasonalChecks[it.key];
            return (
              <label
                key={it.key}
                className={`cursor-pointer rounded-xl border p-4 flex items-start justify-between gap-3 transition-colors ${
                  checked
                    ? "border-[#0F9D91] bg-[#0F9D91]/5"
                    : "border-[#D9DCEB] bg-[#F6F7FB] hover:border-[#5B3CC5]/50"
                }`}
              >
                <div>
                  <span className="font-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#172554] text-white">
                    {it.badge}
                  </span>
                  <span className="block text-xs font-bold text-[#172554] mt-2">
                    {ar ? it.ar : it.en}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSeasonCheck(it.key)}
                  className="accent-[#0F9D91] w-4 h-4 mt-0.5"
                />
              </label>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-xl p-5 border border-[#D9DCEB]">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <h4 className="text-sm font-bold text-[#172554]">
            {ar
              ? "منحنى الطلب الموسمي المتوقع"
              : "Projected Ramadan & Eid Demand Curve"}
          </h4>
          <span className="text-[11px] font-num text-slate-600">
            {ar ? "مؤشر 100 = أسبوع عادي" : "Index 100 = Normal week"}
          </span>
        </div>

        <div className="relative h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={SEASONAL_CURVE}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#EEF0F8"
                vertical={false}
              />
              <XAxis
                dataKey={ar ? "label_ar" : "label_en"}
                reversed={ar}
                tick={{ fill: "#475569", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                domain={[80, 200]}
                orientation={ar ? "right" : "left"}
                tick={{ fill: "#475569", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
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
              />
              <Area
                type="monotone"
                dataKey="projected"
                name={ar ? "الطلب المتوقع" : "Projected index"}
                stroke="#5B3CC5"
                strokeWidth={2.5}
                fill="#5B3CC5"
                fillOpacity={0.14}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name={ar ? "المعتاد (100)" : "Baseline (100)"}
                stroke="#64748B"
                strokeDasharray="5 5"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
