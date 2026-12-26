"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Download,
  Info,
  Link2,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { ComputedMetrics, WorkspaceTab } from "@/types/tijriva";
import { downloadCsv, rowsToCsv } from "@/lib/posImport";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import { KpiStrip } from "@/components/workspace/KpiStrip";
import { MarginTable, OverviewCharts } from "@/components/workspace/MarginTable";
import { SentinelFeed } from "@/components/workspace/SentinelFeed";
import { SeasonalPlanner } from "@/components/workspace/SeasonalPlanner";
import { AiAdvisorPanel } from "@/components/workspace/AiAdvisorDrawer";
import { DatasetReportCard } from "@/components/workspace/DatasetReportCard";
import { MaskedReveal } from "@/components/ui/MotionPrimitives";

interface LiveWorkspaceProps {
  metrics: ComputedMetrics;
  activeAlertsCount: number;
}

export function LiveWorkspace({
  metrics,
  activeAlertsCount,
}: LiveWorkspaceProps) {
  const {
    lang,
    activeTab,
    isSample,
    user,
    activeDatasetId,
    activeSheetName,
    sourceName,
    rows,
    importAudit,
    savedDatasets,
    dismissedAlerts,
    setActiveTab,
    setModal,
    setAdvisorDrawerOpen,
    openSavedDataset,
    deleteSavedDataset,
    resetSample,
    pushToast,
  } = useTijrivaStore();
  const ar = lang === "ar";
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeAlerts = metrics.alerts.filter((a) => !dismissedAlerts[a.id]);
  const ins = metrics.insights;

  const handleExport = () => {
    downloadCsv(
      rowsToCsv(rows),
      `TIJRIVA-${new Date().toISOString().slice(0, 10)}.csv`
    );
    pushToast(ar ? "تم تصدير البيانات." : "CSV exported.", "teal");
  };

  const handleDeleteDataset = async (id: string, name: string) => {
    setDeletingId(id);
    const ok = await deleteSavedDataset(id);
    setDeletingId(null);
    if (ok) {
      pushToast(
        ar
          ? `تم حذف «${name}» وسجل المحادثة المرتبط به.`
          : `Deleted "${name}" and its conversation history.`,
        "teal"
      );
    } else {
      pushToast(ar ? "تعذر حذف البيانات." : "Could not delete dataset.", "coral");
    }
  };

  const navItems: {
    id: WorkspaceTab;
    en: string;
    ar: string;
    badge?: number;
  }[] = [
    { id: "overview", en: "Profit overview", ar: "ملخص الربح" },
    { id: "products", en: "Products", ar: "المنتجات" },
    {
      id: "sentinel",
      en: "Sentinel",
      ar: "سنتينل",
      badge: activeAlertsCount > 0 ? activeAlertsCount : undefined,
    },
    { id: "seasons", en: "Seasons", ar: "المواسم" },
    { id: "advisor", en: "AI Advisor", ar: "المستشار الذكي" },
  ];

  return (
    <section
      id="workspace"
      className="scroll-mt-24 bg-[#FAF9F6] text-[#172554] border-y border-[#D9DCEB] py-16 lg:py-24 px-4 sm:px-6 lg:px-10 xl:px-12"
    >
      <div className="max-w-7xl mx-auto">
        {/* Saved Client Datasets Strip (when signed in) */}
        {user && savedDatasets.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600 me-1">
              {ar ? "ملفاتك المحفوظة:" : "Saved workspaces:"}
            </span>
            <button
              type="button"
              onClick={resetSample}
              className={`cursor-pointer px-3 py-1.5 rounded-full border font-medium transition-colors ${
                isSample
                  ? "bg-[#172554] text-white border-[#172554]"
                  : "bg-white text-[#172554] border-[#D9DCEB] hover:border-[#5B3CC5]"
              }`}
            >
              {ar ? "النموذج التجريبي" : "Sample Demo"}
            </button>
            {savedDatasets.map((ds) => {
              const active = ds.id === activeDatasetId && !isSample;
              return (
                <div
                  key={ds.id}
                  className={`inline-flex items-center rounded-full border transition-colors ${
                    active
                      ? "bg-[#172554] text-white border-[#172554]"
                      : "bg-white text-[#172554] border-[#D9DCEB]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void openSavedDataset(ds.id)}
                    className="cursor-pointer ps-3 pe-2 py-1.5 text-xs font-medium truncate max-w-[200px]"
                  >
                    {ds.sourceName}
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === ds.id}
                    onClick={() => void handleDeleteDataset(ds.id, ds.sourceName)}
                    aria-label={ar ? `حذف ${ds.sourceName}` : `Delete ${ds.sourceName}`}
                    className={`cursor-pointer pe-2.5 ps-1 py-1.5 transition-colors ${
                      active
                        ? "text-[#CAD3EA] hover:text-white"
                        : "text-slate-400 hover:text-[#C2273B]"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Upper Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-7">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#172554]/75">
              <span className="font-bold text-[#172554]">
                {ar ? "تيجريفا" : "TIJRIVA"}
              </span>
              <span className="mx-2 text-[#172554]/30">/</span>
              <span>
                {ar ? "مساحة العمل الذكية" : "LIVE INTELLIGENCE WORKSPACE"}
              </span>
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <MaskedReveal>
                <h2 className="text-3xl sm:text-[2.5rem] font-bold tracking-[-0.03em] text-[#172554] leading-[1.08]">
                  {sourceName}
                </h2>
              </MaskedReveal>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                  isSample
                    ? "bg-[#ECE8FC] text-[#172554]"
                    : "bg-[#0F9D91]/12 text-[#0B7A70]"
                }`}
              >
                {isSample
                  ? ar
                    ? "بيانات تجريبية"
                    : "Sample data"
                  : activeDatasetId
                    ? ar
                      ? "محفوظ في حسابك"
                      : "Saved workspace"
                    : ar
                      ? "معاينة مرفوعة"
                      : "Uploaded workbook"}
              </span>
            </div>

            <p className="text-sm text-[#172554]/70 flex flex-wrap items-center gap-2">
              <span className="font-num">{metrics.dateRange}</span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-num">{rows.length}</span>{" "}
                {ar ? "صف" : "rows"}
              </span>
              {!isSample && activeSheetName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {ar ? "الورقة:" : "Sheet:"}{" "}
                    <strong className="font-medium text-[#172554]">
                      {activeSheetName}
                    </strong>
                  </span>
                </>
              )}
              {importAudit && importAudit.skippedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-num text-[#C2273B]">
                    {importAudit.skippedCount}{" "}
                    {ar ? "صف مستبعد" : "skipped"}
                  </span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setModal("upload")}
              className="cursor-pointer min-h-[44px] h-10 px-4 rounded-[10px] bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>{ar ? "رفع ملف" : "Upload file"}</span>
            </button>

            <button
              type="button"
              onClick={() => setModal("connector")}
              className="cursor-pointer min-h-[44px] h-10 px-4 rounded-[10px] bg-white border border-[#D9DCEB] hover:border-[#5B3CC5]/60 text-[#172554] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Link2 className="w-4 h-4 text-[#172554]/75" />
              <span>{ar ? "ربط" : "Connect"}</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="cursor-pointer min-h-[44px] h-10 px-4 rounded-[10px] bg-white border border-[#D9DCEB] hover:border-[#5B3CC5]/60 text-[#172554] text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-[#172554]/75" />
              <span>{ar ? "تصدير CSV" : "Export CSV"}</span>
            </button>

            {!isSample && (
              <button
                type="button"
                onClick={resetSample}
                title={ar ? "استعادة النموذج" : "Reset sample"}
                aria-label={ar ? "استعادة النموذج" : "Reset sample"}
                className="cursor-pointer min-h-[44px] h-10 w-10 rounded-[10px] bg-white border border-[#D9DCEB] hover:border-[#5B3CC5]/60 text-[#172554] inline-flex items-center justify-center transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Slim Horizontal Underline Navigation with 44px touch targets */}
        <div className="border-b border-[#D9DCEB] mb-6 sm:mb-7 overflow-x-auto overflow-y-hidden [-webkit-overflow-scrolling:touch]">
          <div
            role="tablist"
            aria-label={ar ? "وحدات مساحة العمل" : "Workspace modules"}
            className="flex items-center gap-5 sm:gap-7 min-w-max pe-4"
          >
            {navItems.map(({ id, en, ar: arLabel, badge }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(id)}
                  className={`relative cursor-pointer min-h-[44px] py-2.5 text-xs sm:text-sm whitespace-nowrap transition-colors inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B3CC5] rounded-t ${
                    active
                      ? "font-semibold text-[#5B3CC5]"
                      : "font-medium text-[#172554]/80 hover:text-[#172554]"
                  }`}
                >
                  <span>{ar ? arLabel : en}</span>
                  {typeof badge === "number" && (
                    <span className="sr-only">
                      {badge} {ar ? "تنبيهات" : "alerts"}
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="workspaceTabUnderline"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 36,
                      }}
                      className="absolute inset-x-0 bottom-0 h-[2.5px] bg-[#5B3CC5] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Immediate Plain-Language Insights Strip (for Uploaded Datasets) */}
        {!isSample && activeTab === "overview" && (
          <div className="mb-5 rounded-[14px] bg-white border border-[#D9DCEB] px-5 py-4 space-y-2.5 text-xs">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <span className="text-slate-500 block">
                  {ar ? "أعلى منتج مبيعاً" : "Top product by revenue"}
                </span>
                <span className="font-semibold text-[#172554]">
                  {ins.topProductByRevenue
                    ? `${ins.topProductByRevenue.product} · SAR ${ins.topProductByRevenue.revenue.toLocaleString("en-US")}`
                    : "—"}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  {ar ? "أكبر تغير شهري متكافئ" : "Comparable MoM sales shift"}
                </span>
                <span className="font-semibold text-[#172554]">
                  {ar ? ins.largestMomChange.reason_ar : ins.largestMomChange.reason_en}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  {ar ? "تغطية التكلفة والموثوقية" : "Cost coverage & traceability"}
                </span>
                <span className="font-num font-semibold text-[#0B7A70]">
                  {ins.costCoveragePct}% {ar ? "مغطى بتكلفة" : "cost-known"} ·{" "}
                  {ins.zeroCostRows} {ar ? "تكلفة صفرية" : "SAR 0 cost"}
                </span>
              </div>
            </div>

            {(ar ? ins.missingDataNotes_ar : ins.missingDataNotes_en).length > 0 && (
              <div className="pt-2.5 border-t border-[#E8EAF2] text-[11px] text-slate-600 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 text-[#5B3CC5] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  {(ar ? ins.missingDataNotes_ar : ins.missingDataNotes_en).map(
                    (note, i) => (
                      <p key={i}>{note}</p>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Saved Background AI Report Status, Narrative & Retry */}
        {!isSample && activeDatasetId && activeTab === "overview" && (
          <DatasetReportCard datasetId={activeDatasetId} />
        )}

        {/* Active Module Content */}
        <div className="space-y-5">
          {activeTab === "overview" && (
            <>
              <KpiStrip metrics={metrics} />
              <OverviewCharts metrics={metrics} />
            </>
          )}

          {activeTab === "products" && <MarginTable metrics={metrics} />}

          {activeTab === "sentinel" && <SentinelFeed alerts={activeAlerts} />}

          {activeTab === "seasons" && <SeasonalPlanner />}

          {activeTab === "advisor" && <AiAdvisorPanel metrics={metrics} />}
        </div>

        {/* Quiet Bottom-Right Ask AI Advisor Trigger */}
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setAdvisorDrawerOpen(true)}
            className="cursor-pointer min-h-[44px] h-10 px-4 rounded-[10px] bg-white border border-[#D9DCEB] hover:border-[#5B3CC5]/60 text-[#172554] text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-[#5B3CC5]" />
            <span>{ar ? "اسأل المستشار الذكي" : "Ask AI Advisor"}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
