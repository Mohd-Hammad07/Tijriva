"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useTijrivaStore } from "@/store/useTijrivaStore";
import type { GeneratedDatasetReport } from "@/types/tijriva";

export function DatasetReportCard({ datasetId }: { datasetId: string }) {
  const {
    lang,
    reportJobByDataset,
    reportsByDataset,
    fetchDatasetReport,
    retryDatasetReport,
    pushToast,
  } = useTijrivaStore();

  const ar = lang === "ar";
  const job = reportJobByDataset[datasetId] ?? null;
  const report = reportsByDataset[datasetId] ?? null;
  const [expanded, setExpanded] = useState(true);
  const [showSources, setShowSources] = useState(false);
  const [retrying, setRetrying] = useState(false);

  // Initial fetch if we do not yet know job status, plus calm polling while queued/generating
  useEffect(() => {
    void fetchDatasetReport(datasetId);
  }, [datasetId, fetchDatasetReport]);

  useEffect(() => {
    if (!job || (job.status !== "queued" && job.status !== "generating")) {
      return;
    }
    const timer = setInterval(() => {
      void fetchDatasetReport(datasetId);
    }, 3000);
    return () => clearInterval(timer);
  }, [datasetId, job, fetchDatasetReport]);

  if (!job && !report) return null;

  const handleRetry = async () => {
    setRetrying(true);
    const ok = await retryDatasetReport(datasetId);
    setRetrying(false);
    if (!ok) {
      pushToast(
        ar ? "تعذر إعادة طلب التقرير." : "Could not retry report generation.",
        "coral"
      );
    } else {
      pushToast(
        ar ? "تمت جدولة إعادة توليد التقرير." : "Report retry queued.",
        "teal"
      );
    }
  };

  const renderStatusPill = () => {
    if (job?.status === "ready" || report) {
      const modelLabel = report?.modelName || job?.modelName || "gemini-3.8-flash";
      const providerPrefix = report?.provider === "ollama" ? "Ollama" : "Gemini";
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#0F9D91]/10 text-[#0B7A70] border border-[#0F9D91]/25">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>
            {ar ? "التقرير جاهز" : "Report ready"} · {providerPrefix} · {modelLabel}
          </span>
        </span>
      );
    }

    if (job?.status === "generating") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#5B3CC5]/10 text-[#5B3CC5] border border-[#5B3CC5]/25">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          <span>
            {ar ? "جارٍ إعداد التقرير في الخلفية..." : "Generating background report..."}
          </span>
        </span>
      );
    }

    if (job?.status === "failed") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>{ar ? "تعذر توليد التقرير" : "Report failed"}</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6F7FB] text-[#172554] border border-[#D9DCEB]">
        <Clock className="w-3.5 h-3.5 text-[#5B3CC5]" />
        <span>{ar ? "في قائمة الانتظار" : "Report queued"}</span>
      </span>
    );
  };

  const renderSectionBlock = (
    section: GeneratedDatasetReport["sections"]["overview"] | null
  ) => {
    if (!section || !section.body) return null;
    return (
      <div className="rounded-xl bg-[#F6F7FB]/80 border border-[#E8EAF2] p-3.5 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-[#172554]">{section.heading}</h4>
          {section.sourceRows.length > 0 && (
            <span className="text-[10px] font-num text-slate-500">
              {ar ? "الصفوف:" : "Rows:"} {section.sourceRows.slice(0, 6).join(", ")}
              {section.sourceRows.length > 6 ? "…" : ""}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
          {section.body}
        </p>
      </div>
    );
  };

  return (
    <div
      className="mb-5 rounded-[14px] bg-white border border-[#D9DCEB] px-5 py-4 space-y-3"
      data-testid="background-report-card"
      data-report-status={job?.status || (report ? "ready" : "unknown")}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.1em] uppercase text-[#5B3CC5]">
            <FileText className="w-3.5 h-3.5" />
            <span>{ar ? "تقرير الذكاء الاصطناعي المحفوظ" : "Saved AI Report"}</span>
          </span>
          {renderStatusPill()}
        </div>

        <div className="flex items-center gap-2">
          {job?.status === "failed" && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetry}
              className="cursor-pointer disabled:opacity-50 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${retrying ? "animate-spin" : ""}`} />
              <span>{ar ? "إعادة المحاولة" : "Retry report"}</span>
            </button>
          )}

          {report && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="cursor-pointer min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D9DCEB] hover:border-[#5B3CC5] text-xs font-semibold text-[#172554] inline-flex items-center gap-1.5 transition-colors"
            >
              <span>
                {expanded
                  ? ar
                    ? "طي التقرير"
                    : "Collapse"
                  : ar
                    ? "عرض التقرير"
                    : "Expand report"}
              </span>
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>

      {job?.status === "failed" && job.lastError && (
        <p className="text-xs text-rose-700 bg-rose-50/80 border border-rose-200 rounded-lg px-3 py-2">
          {job.lastError}
        </p>
      )}

      {(job?.status === "queued" || job?.status === "generating") && !report && (
        <p className="text-xs text-slate-600">
          {ar
            ? "يمكنك تصفح الأرقام والرسوم البيانية وطرح الأسئلة على المستشار الآن بينما يُستكمل التقرير في الخلفية."
            : "Your dashboard figures and Ask AI Advisor work immediately while your verified background report finishes."}
        </p>
      )}

      {report && (
        <div className="space-y-3 pt-1">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#172554]">
              {report.title}
            </h3>
            <p className="text-[11px] font-num text-slate-500 mt-0.5">
              {report.metadata.fileName} · {report.metadata.sheetName} ·{" "}
              {report.metadata.dateRange} · {report.metadata.acceptedRowCount}{" "}
              {ar ? "صفاً مقبولاً" : "accepted rows"}
            </p>
            <p className="text-xs sm:text-[13px] text-slate-700 leading-relaxed mt-2">
              {report.summary}
            </p>
          </div>

          {expanded && (
            <div className="space-y-3 pt-2 border-t border-[#E8EAF2]">
              <div className="grid md:grid-cols-2 gap-3">
                {renderSectionBlock(report.sections.overview)}
                {renderSectionBlock(report.sections.leadingProducts)}
                {renderSectionBlock(report.sections.marginAndProfit)}
                {renderSectionBlock(report.sections.periodChanges)}
                {renderSectionBlock(report.sections.dataQuality)}
                {renderSectionBlock(report.sections.whatToCheckNext)}
              </div>

              {report.sourceRowRefs.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowSources((v) => !v)}
                    className="cursor-pointer text-[11px] font-semibold text-[#5B3CC5] hover:underline"
                  >
                    {showSources
                      ? ar
                        ? "إخفاء الصفوف المصدرية للتحقق"
                        : "Hide verified source rows"
                      : ar
                        ? `فحص الصفوف المصدرية (${report.sourceRowRefs.length})`
                        : `Inspect verified source rows (${report.sourceRowRefs.length})`}
                  </button>

                  {showSources && (
                    <div className="mt-2 rounded-xl border border-[#D9DCEB] overflow-x-auto max-h-56">
                      <table className="w-full text-[11px] text-start border-collapse">
                        <thead className="bg-[#F6F7FB] border-b border-[#D9DCEB] text-[#172554]">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-num">Row</th>
                            <th className="px-2.5 py-1.5 text-start">Date</th>
                            <th className="px-2.5 py-1.5 text-start">Product</th>
                            <th className="px-2.5 py-1.5 text-start font-num">Sales</th>
                            <th className="px-2.5 py-1.5 text-start font-num">Direct Cost</th>
                            <th className="px-2.5 py-1.5 text-start font-num">Gross Profit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF0F7]">
                          {report.sourceRowRefs.map((row) => (
                            <tr key={row.rowNumber} className="hover:bg-[#F9FAFC]">
                              <td className="px-2.5 py-1.5 font-num font-semibold text-[#5B3CC5]">
                                {row.rowNumber}
                              </td>
                              <td className="px-2.5 py-1.5 font-num text-slate-600">
                                {row.date}
                              </td>
                              <td className="px-2.5 py-1.5 font-medium text-[#172554]">
                                {row.product}
                              </td>
                              <td className="px-2.5 py-1.5 font-num text-[#172554]">
                                SAR {row.sales.toLocaleString("en-US")}
                              </td>
                              <td className="px-2.5 py-1.5 font-num text-slate-600">
                                {row.costKnown && row.cost !== null
                                  ? `SAR ${row.cost.toLocaleString("en-US")}`
                                  : ar
                                    ? "غير معروف"
                                    : "Unknown"}
                              </td>
                              <td className="px-2.5 py-1.5 font-num text-[#0B7A70]">
                                {row.grossProfit !== null
                                  ? `SAR ${row.grossProfit.toLocaleString("en-US")}`
                                  : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
