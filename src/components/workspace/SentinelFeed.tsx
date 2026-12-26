"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { SentinelAlert } from "@/types/tijriva";
import { useTijrivaStore } from "@/store/useTijrivaStore";

/**
 * 30x30px navy-framed Sentinel pulse chip (Build Instructions Section 5).
 */
export function SentinelRadarChip() {
  const ref = useRef<HTMLCanvasElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let pulse = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, 30, 30);
      ctx.fillStyle = "#172554";
      ctx.fillRect(0, 0, 30, 30);

      if (!prefersReducedMotion) {
        ctx.beginPath();
        ctx.arc(15, 15, 3 + pulse * 10, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(242, 169, 59, ${1 - pulse})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(15, 15, 9, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(242, 169, 59, 0.45)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(15, 15, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#F2A93B";
      ctx.fill();
    };

    if (prefersReducedMotion) {
      drawFrame();
      return;
    }

    const tick = () => {
      pulse = (pulse + 0.025) % 1;
      drawFrame();
      rafId = requestAnimationFrame(tick);
    };
    tick();

    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  return (
    <span className="inline-flex items-center justify-center w-[30px] h-[30px] rounded-[9px] bg-[#172554] overflow-hidden shrink-0 border border-[#F2A93B]/40">
      <canvas ref={ref} width={30} height={30} aria-hidden="true" />
    </span>
  );
}

interface SentinelFeedProps {
  alerts: SentinelAlert[];
}

export function SentinelFeed({ alerts }: SentinelFeedProps) {
  const { lang, approvedAlerts, approveAlert, dismissAlert, pushToast } =
    useTijrivaStore();
  const ar = lang === "ar";

  if (alerts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-[#D9DCEB] p-8 text-center text-xs text-slate-600">
        {ar
          ? "تمت مراجعة جميع التنبيهات الحالية."
          : "All current alerts have been reviewed."}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-[#D9DCEB] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#172554]">
            {ar ? "تنبيهات سنتينل النشطة" : "Active Sentinel Alerts"}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#F2A93B]/15 text-[#172554] font-num font-bold">
            {alerts.length}
          </span>
        </div>
        <span className="text-[11px] text-slate-600">
          {ar
            ? "توصيات تتطلب اعتماد المالك قبل أي تعديل"
            : "Every recommendation requires explicit owner approval"}
        </span>
      </div>

      <div className="space-y-3">
        {alerts.map((a) => {
          const sevBorder =
            a.severity === "high"
              ? "border-s-4 border-s-[#E5364B]"
              : a.severity === "medium"
                ? "border-s-4 border-s-[#F2A93B]"
                : "border-s-4 border-s-[#0F9D91]";
          const isApproved = !!approvedAlerts[a.id];

          return (
            <div
              key={a.id}
              className={`bg-white rounded-xl border border-[#D9DCEB] ${sevBorder} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="flex items-start gap-3.5">
                <SentinelRadarChip />
                <div className="space-y-1.5">
                  <div className="flex items-center flex-wrap gap-2">
                    <p className="font-bold text-sm text-[#172554]">
                      {ar ? a.title_ar : a.title_en}
                    </p>
                    {a.isSample && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#F6F7FB] border border-[#D9DCEB] text-slate-600 font-semibold">
                        {ar ? "تنبيه تجريبي" : "Sample alert"}
                      </span>
                    )}
                    <span className="text-[10px] font-num text-slate-500">
                      {a.source}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {ar ? a.impact_ar : a.impact_en}
                  </p>
                  <p className="text-xs text-[#0B7A70] bg-[#0F9D91]/8 border border-[#0F9D91]/25 rounded-lg px-2.5 py-1.5 inline-block">
                    <strong>{ar ? "التوصية:" : "Suggested:"}</strong>{" "}
                    {ar ? a.action_ar : a.action_en}
                  </p>
                </div>
              </div>

              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    approveAlert(a.id);
                    pushToast(ar ? "تم الاعتماد." : "Approved.", "teal");
                  }}
                  className={`cursor-pointer h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                    isApproved
                      ? "bg-[#0F9D91] text-white"
                      : "bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white"
                  }`}
                >
                  {isApproved
                    ? ar
                      ? "✓ معتمد"
                      : "✓ Approved"
                    : ar
                      ? "اعتماد"
                      : "Approve"}
                </button>
                <button
                  type="button"
                  onClick={() => dismissAlert(a.id)}
                  className="cursor-pointer h-9 px-3.5 rounded-lg border border-[#D9DCEB] hover:bg-[#F6F7FB] text-xs font-semibold text-slate-600"
                >
                  {ar ? "تجاهل" : "Dismiss"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
