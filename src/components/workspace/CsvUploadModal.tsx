"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  ShieldAlert,
  UploadCloud,
  X,
} from "lucide-react";
import type { ColumnMapping, ParsedWorkbook } from "@/types/tijriva";
import { buildSampleSaudiCafeCsv } from "@/data/sampleCafeData";
import {
  downloadCsv,
  normalizeSheetPreview,
  parsePosWorkbook,
  toWorkbookMapping,
} from "@/lib/posImport";
import { useTijrivaStore } from "@/store/useTijrivaStore";

export function CsvUploadModal() {
  const {
    lang,
    modal,
    user,
    savedDatasets,
    knownFingerprints,
    setModal,
    loadCustomData,
    refreshSavedDatasets,
    openSavedDataset,
    pushToast,
  } = useTijrivaStore();
  const ar = lang === "ar";

  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheet, setSelectedSheet] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSkippedDetails, setShowSkippedDetails] = useState(false);
  const [colMap, setColMap] = useState<ColumnMapping>({
    date: "",
    product: "",
    revenue: "",
    cost: "",
    costBasis: "total",
    category: "",
    quantity: "",
    opex: "",
  });

  const activeSheet = useMemo(
    () => (workbook && selectedSheet ? workbook.sheets[selectedSheet] : undefined),
    [workbook, selectedSheet]
  );

  const normalizationPreview = useMemo(() => {
    if (!workbook || !activeSheet) return null;
    return normalizeSheetPreview(activeSheet, workbook.fileName, colMap);
  }, [workbook, activeSheet, colMap]);

  if (modal !== "upload") return null;

  const applySheet = (wb: ParsedWorkbook, sheetName: string) => {
    const s = wb.sheets[sheetName];
    if (!s) return;
    setSelectedSheet(sheetName);
    const m = s.suggestedMapping;
    setColMap({
      date: m.date,
      product: m.product,
      revenue: m.sales,
      cost: m.cost,
      costBasis: m.costBasis,
      category: m.category,
      quantity: m.quantity,
      opex: m.opex,
    });
    setShowSkippedDetails(false);
  };

  const processSelectedFile = async (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      pushToast(
        ar
          ? "حجم الملف يتجاوز الحد المسموح (4 ميجابايت)."
          : "File exceeds the 4 MB upload size limit.",
        "coral"
      );
      return;
    }

    try {
      const parsed = await parsePosWorkbook(file);
      if (!parsed.sheetNames.length || !parsed.defaultSheet) {
        pushToast(
          ar ? "الملف فارغ أو لا يحتوي على صفوف صالحة." : "Workbook has no readable sheets or rows.",
          "coral"
        );
        return;
      }
      setWorkbook(parsed);
      applySheet(parsed, parsed.defaultSheet);
    } catch {
      pushToast(
        ar ? "تعذر قراءة الملف. تأكد من صيغة CSV أو Excel." : "Could not parse spreadsheet.",
        "coral"
      );
    }
  };

  const handleDownloadSampleCsv = () => {
    downloadCsv(buildSampleSaudiCafeCsv(), "TIJRIVA-Sample-Saudi-Cafe.csv");
    pushToast(
      ar
        ? "تم تحميل نموذج مقهى سعودي CSV."
        : "Sample Saudi Café CSV downloaded.",
      "teal"
    );
  };

  const existingDuplicate = normalizationPreview
    ? savedDatasets.find(
        (d) => d.contentFingerprint === normalizationPreview.audit.fingerprint
      ) || null
    : null;

  const isLocalDuplicate = Boolean(
    normalizationPreview &&
      knownFingerprints.includes(normalizationPreview.audit.fingerprint)
  );

  const handleCommit = async () => {
    if (!workbook || !activeSheet || !normalizationPreview) return;

    const { rows, saleRows, audit } = normalizationPreview;
    if (!rows.length) {
      pushToast(
        ar ? "لا توجد صفوف صالحة للاستيراد." : "No valid accepted rows found.",
        "coral"
      );
      return;
    }

    if (existingDuplicate || isLocalDuplicate) {
      pushToast(
        ar
          ? "تم استيراد هذا الملف والورقة مسبقاً — مُنع التكرار لتفادي مضاعفة المبيعات."
          : "Duplicate upload blocked — this exact sheet is already imported.",
        "coral"
      );
      if (existingDuplicate) {
        await openSavedDataset(existingDuplicate.id);
        setModal(null);
      }
      return;
    }

    if (user?.accessToken) {
      setIsSaving(true);
      try {
        const res = await fetch("/api/datasets", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${user.accessToken}`,
          },
          body: JSON.stringify({
            sourceName: `${workbook.fileName} (${activeSheet.sheetName})`,
            fileName: workbook.fileName,
            sheetName: activeSheet.sheetName,
            costBasis: toWorkbookMapping(colMap).costBasis,
            lang,
            rows,
            auditSummary: audit,
          }),
        });

        const payload = (await res.json()) as {
          error?: string;
          duplicateDataset?: { id: string };
          dataset?: { id: string; sourceName: string };
          reportJob?: import("@/types/tijriva").DatasetReportJob | null;
          report?: import("@/types/tijriva").GeneratedDatasetReport | null;
        };

        if (res.status === 409) {
          pushToast(
            payload.error ||
              (ar
                ? "تم استيراد هذا الملف مسبقاً."
                : "Duplicate upload blocked cleanly."),
            "coral"
          );
          if (payload.duplicateDataset?.id) {
            await openSavedDataset(payload.duplicateDataset.id);
            setModal(null);
          }
          setIsSaving(false);
          return;
        }

        if (!res.ok || !payload.dataset) {
          throw new Error(payload.error || "Could not save dataset.");
        }

        await refreshSavedDatasets();
        loadCustomData(saleRows, payload.dataset.sourceName, {
          sheetName: activeSheet.sheetName,
          datasetId: payload.dataset.id,
          audit,
          reportJob: payload.reportJob ?? null,
          report: payload.report ?? null,
        });
        setModal(null);
        pushToast(
          ar
            ? `تم حفظ ${rows.length} صفاً — التقرير التحليلي يُنشأ الآن في الخلفية.`
            : `Saved ${rows.length} rows — background AI report queued.`,
          "teal"
        );
      } catch (err: unknown) {
        pushToast(
          err instanceof Error ? err.message : "Failed to save dataset.",
          "coral"
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    // Ephemeral unauthenticated local preview
    loadCustomData(saleRows, `${workbook.fileName} (${activeSheet.sheetName})`, {
      sheetName: activeSheet.sheetName,
      datasetId: null,
      audit,
    });
    setModal(null);
    pushToast(
      ar
        ? `تم تحليل ${rows.length} صفاً محلياً (سجّل الدخول للحفظ).`
        : `Analyzed ${rows.length} rows in local preview (sign in to save).`,
      "teal"
    );
  };

  const mappingFields: {
    key: Exclude<keyof ColumnMapping, "costBasis">;
    label: string;
    usage_en: string;
    usage_ar: string;
    req: boolean;
  }[] = [
    {
      key: "date",
      label: ar ? "التاريخ *" : "Date *",
      usage_en: "Groups months & checks comparability",
      usage_ar: "يحدد الأشهر وتكافؤ الفترات",
      req: true,
    },
    {
      key: "product",
      label: ar ? "المنتج / الصنف *" : "Product / Item *",
      usage_en: "Ranks top sellers & profit per product",
      usage_ar: "يرتّب الأكثر مبيعاً والأرباح",
      req: true,
    },
    {
      key: "revenue",
      label: ar ? "المبيعات (ريال) *" : "Sales (SAR) *",
      usage_en: "Summed for total revenue (0 allowed)",
      usage_ar: "يُجمع لحساب إجمالي المبيعات",
      req: true,
    },
    {
      key: "cost",
      label: ar ? "التكلفة المباشرة" : "Direct Cost",
      usage_en: "Blank = unknown; SAR 0 kept cleanly",
      usage_ar: "الفارغ غير معروف؛ الصفر يُحفظ كما هو",
      req: false,
    },
    {
      key: "quantity",
      label: ar ? "الكمية" : "Quantity",
      usage_en: "Used directly for unit-cost multiplication",
      usage_ar: "يُضرب في تكلفة الوحدة عند اختيارها",
      req: false,
    },
    {
      key: "opex",
      label: ar ? "مصاريف تشغيلية" : "Operating Expenses",
      usage_en: "Enables Net Profit calculation when mapped",
      usage_ar: "يتيح حساب صافي الربح عند توفره",
      req: false,
    },
    {
      key: "category",
      label: ar ? "الفئة" : "Category",
      usage_en: "Optional menu grouping",
      usage_ar: "تصنيف اختياري للأصناف",
      req: false,
    },
  ];

  const audit = normalizationPreview?.audit;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#172554]/65 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={ar ? "رفع ملف Excel أو CSV ومطابقة الأعمدة" : "Upload Workbook"}
    >
      <div className="bg-white rounded-t-2xl sm:rounded-2xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto border border-[#D9DCEB]">
        <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-3.5 sm:py-4 border-b border-[#D9DCEB] flex items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-[#172554]">
              {ar
                ? "استيراد ملف مبيعات (.xlsx / .csv) ومراجعة الأوراق"
                : "Import Sales Workbook (.xlsx / .csv) & Preview Sheet"}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {ar
                ? "الخلايا تُقرأ كبيانات فقط دون تشغيل أي وحدات ماكرو أو صيغ"
                : "Spreadsheet cells are read strictly as data — macros & formulas never run"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModal(null)}
            aria-label={ar ? "إغلاق" : "Close modal"}
            className="cursor-pointer min-w-[40px] min-h-[40px] p-1.5 rounded-lg text-slate-500 hover:text-[#172554] hover:bg-[#F6F7FB] inline-flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processSelectedFile(file);
            }}
            className={`rounded-xl border-2 border-dashed p-5 text-center space-y-3 transition-colors ${
              isDragging
                ? "border-[#5B3CC5] bg-[#5B3CC5]/5"
                : "border-[#D9DCEB] bg-[#F6F7FB]"
            }`}
          >
            <FileSpreadsheet className="w-7 h-7 text-[#5B3CC5] mx-auto" />
            <p className="text-xs text-slate-600">
              {ar
                ? "اسحب ملف Excel (.xlsx) أو (.csv) هنا، أو اختر من جهازك"
                : "Drop an Excel (.xlsx) or CSV (.csv) sales file here, or browse from your device"}
            </p>
            <div className="flex flex-wrap justify-center gap-2.5">
              <label className="cursor-pointer min-h-[40px] px-4 py-2 rounded-lg bg-[#5B3CC5] hover:bg-[#4c2fb0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors">
                <UploadCloud className="w-3.5 h-3.5" />
                <span>{ar ? "اختيار ملف XLSX / CSV" : "Select XLSX / CSV"}</span>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void processSelectedFile(file);
                  }}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="cursor-pointer min-h-[40px] px-4 py-2 rounded-lg bg-white border border-[#D9DCEB] hover:border-[#5B3CC5] text-xs font-semibold text-[#172554] inline-flex items-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#0F9D91]" />
                <span>
                  {ar
                    ? "تحميل نموذج مقهى سعودي CSV"
                    : "Download Sample Saudi Café CSV"}
                </span>
              </button>
            </div>

            {workbook && (
              <p className="text-xs font-num font-semibold text-[#0B7A70] pt-1">
                {workbook.fileName} · {workbook.sheetNames.length}{" "}
                {ar ? "ورقة" : workbook.sheetNames.length === 1 ? "sheet" : "sheets"}
              </p>
            )}
          </div>

          {/* Worksheet Selector + Preview + Mapping */}
          {workbook && activeSheet && audit && (
            <div className="space-y-4">
              {/* Sheet selector for multi-sheet workbooks */}
              {workbook.sheetNames.length > 1 && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#172554] block">
                    {ar
                      ? "اختر ورقة العمل (Sheet) للمراجعة:"
                      : "Select worksheet to inspect & import:"}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {workbook.sheetNames.map((name) => {
                      const sData = workbook.sheets[name];
                      const active = name === selectedSheet;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => applySheet(workbook, name)}
                          className={`cursor-pointer px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                            active
                              ? "bg-[#172554] text-white border-[#172554]"
                              : "bg-white text-[#172554] border-[#D9DCEB] hover:border-[#5B3CC5]"
                          }`}
                        >
                          <span>{name}</span>{" "}
                          <span className="font-num opacity-75">
                            ({sData?.totalRawRows ?? 0})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Compact Sheet Preview Table */}
              <div className="rounded-xl border border-[#D9DCEB] overflow-hidden">
                <div className="px-3.5 py-2 bg-[#F6F7FB] border-b border-[#D9DCEB] flex items-center justify-between text-[11px] font-semibold text-[#172554]">
                  <span>
                    {ar
                      ? `معاينة أول ${activeSheet.previewRows.length} صفوف (${activeSheet.sheetName})`
                      : `Preview (${activeSheet.previewRows.length} of ${activeSheet.totalRawRows} rows · ${activeSheet.sheetName})`}
                  </span>
                  <span className="font-num text-slate-500">
                    {activeSheet.headers.length} {ar ? "أعمدة" : "cols"}
                  </span>
                </div>
                <div className="overflow-x-auto max-h-40">
                  <table className="w-full text-[11px] text-start border-collapse">
                    <thead className="bg-white border-b border-[#D9DCEB] sticky top-0">
                      <tr>
                        <th className="px-2.5 py-1.5 font-num text-slate-500 font-semibold text-start">
                          #
                        </th>
                        {activeSheet.headers.map((h) => (
                          <th
                            key={h}
                            className="px-2.5 py-1.5 font-semibold text-[#172554] whitespace-nowrap text-start"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF0F8] bg-white">
                      {activeSheet.previewRows.map((pr) => (
                        <tr key={pr.rowNumber}>
                          <td className="px-2.5 py-1 font-num text-slate-400">
                            {pr.rowNumber}
                          </td>
                          {activeSheet.headers.map((h) => (
                            <td
                              key={h}
                              className="px-2.5 py-1 text-slate-700 whitespace-nowrap max-w-[160px] truncate"
                            >
                              {pr.cells[h] === "" ? (
                                <span className="text-slate-300 italic">blank</span>
                              ) : (
                                pr.cells[h]
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Column Mappings + Clear Usage Semantics */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#172554]">
                    {ar
                      ? "تأكيد مطابقة الأعمدة وطريقة الحساب"
                      : "Confirm column mapping & calculation rules"}
                  </p>
                  <div className="inline-flex items-center rounded-lg border border-[#D9DCEB] bg-[#F6F7FB] p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setColMap((p) => ({ ...p, costBasis: "total" }))
                      }
                      className={`cursor-pointer px-2.5 py-1 rounded-md transition-colors ${
                        colMap.costBasis === "total"
                          ? "bg-[#172554] text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {ar ? "التكلفة: إجمالي السطر" : "Cost: Total row"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setColMap((p) => ({ ...p, costBasis: "unit" }))
                      }
                      className={`cursor-pointer px-2.5 py-1 rounded-md transition-colors ${
                        colMap.costBasis === "unit"
                          ? "bg-[#172554] text-white"
                          : "text-slate-600"
                      }`}
                    >
                      {ar ? "التكلفة: للوحدة (× الكمية)" : "Cost: Unit (× Qty)"}
                    </button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {mappingFields.map((f) => (
                    <label key={f.key} className="space-y-1 block">
                      <span className="font-semibold text-[#172554] flex items-center justify-between gap-1">
                        <span>{f.label}</span>
                        <span className="text-[10px] font-normal text-slate-500 truncate">
                          {ar ? f.usage_ar : f.usage_en}
                        </span>
                      </span>
                      <select
                        value={colMap[f.key]}
                        onChange={(e) =>
                          setColMap((prev) => ({
                            ...prev,
                            [f.key]: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#D9DCEB] bg-white text-[#172554]"
                      >
                        <option value="">
                          {f.req
                            ? ar
                              ? "-- اختر عموداً --"
                              : "-- Select column --"
                            : ar
                              ? "-- غير متوفر --"
                              : "-- Not mapped --"}
                        </option>
                        {activeSheet.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </div>

              {/* Accepted vs Skipped Audit Summary */}
              <div className="rounded-xl bg-[#F6F7FB] p-3.5 border border-[#D9DCEB] space-y-2.5 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-600 block">
                      {ar ? "صفوف مقبولة" : "Accepted"}
                    </span>
                    <span className="font-num font-bold text-[#0B7A70] text-sm">
                      {audit.acceptedCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 block">
                      {ar ? "صفوف مستبعدة" : "Skipped"}
                    </span>
                    <span className="font-num font-bold text-[#C2273B] text-sm">
                      {audit.skippedCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 block">
                      {ar ? "تكلفة غير معروفة" : "Blank cost (unknown)"}
                    </span>
                    <span className="font-num font-bold text-[#172554] text-sm">
                      {audit.unknownCostCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 block">
                      {ar ? "تكلفة صفرية (0)" : "Genuine 0 cost"}
                    </span>
                    <span className="font-num font-bold text-[#172554] text-sm">
                      {audit.zeroCostCount}
                    </span>
                  </div>
                </div>

                {audit.formulasNeutralizedCount > 0 && (
                  <p className="text-[11px] text-slate-600 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#5B3CC5]" />
                    <span>
                      {ar
                        ? `تم تعطيل ${audit.formulasNeutralizedCount} صيغ/معادلات نصية وقراءتها كبيانات آمنة.`
                        : `${audit.formulasNeutralizedCount} cell formula/trigger string(s) neutralized safely as inert text.`}
                    </span>
                  </p>
                )}

                {audit.skippedCount > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowSkippedDetails((v) => !v)}
                      className="cursor-pointer text-[11px] font-semibold text-[#5B3CC5] hover:underline"
                    >
                      {showSkippedDetails
                        ? ar
                          ? "إخفاء أسباب الاستبعاد"
                          : "Hide skipped row reasons"
                        : ar
                          ? `عرض أسباب استبعاد ${audit.skippedCount} صفوف`
                          : `Inspect ${audit.skippedCount} skipped row reason(s)`}
                    </button>
                    {showSkippedDetails && (
                      <ul className="mt-2 space-y-1 max-h-28 overflow-y-auto text-[11px] text-slate-700 bg-white p-2.5 rounded-lg border border-[#D9DCEB]">
                        {audit.skippedRows.slice(0, 15).map((sr) => (
                          <li key={`${sr.rowNumber}-${sr.reasonCode}`}>
                            <span className="font-num font-semibold text-[#172554]">
                              Row {sr.rowNumber}:
                            </span>{" "}
                            {ar ? sr.reason_ar : sr.reason_en}{" "}
                            {sr.rawSnippet ? `(${sr.rawSnippet})` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Repeat Upload Warning */}
              {(existingDuplicate || isLocalDuplicate) && (
                <div className="rounded-xl border border-[#F2A93B] bg-[#F2A93B]/10 p-3 text-xs text-[#172554] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#C88A2E] shrink-0 mt-0.5" />
                  <span>
                    {ar
                      ? "تم استيراد نفس البيانات من قبل — تم منع إعادة الاستيراد حتى لا تتضاعف المبيعات."
                      : "Repeat upload detected — importing this identical sheet again is blocked to prevent doubling sales."}
                  </span>
                </div>
              )}

              {/* Save mode notice */}
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F9D91] shrink-0" />
                <span>
                  {user
                    ? ar
                      ? `سيتم الحفظ في مساحتك الخاصة (${user.email}) وتتبّع كل رقم برقم الصف.`
                      : `Saving privately to ${user.email} with row-level security & source row numbers.`
                    : ar
                      ? "معاينة محلية مؤقتة — سجّل الدخول لحفظ الملفات وإعادة فتحها لاحقاً."
                      : "Local preview mode — sign in to save imported workbooks across sessions."}
                </span>
              </p>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="cursor-pointer min-h-[40px] px-4 py-2 rounded-lg border border-[#D9DCEB] text-xs font-semibold text-[#172554] hover:bg-[#F6F7FB]"
                >
                  {ar ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  disabled={isSaving || audit.acceptedCount === 0}
                  onClick={handleCommit}
                  className="cursor-pointer disabled:opacity-50 min-h-[40px] px-5 py-2 rounded-lg bg-[#0F9D91] hover:bg-[#0B7A70] text-white text-xs font-semibold transition-colors"
                >
                  {isSaving
                    ? ar
                      ? "جارٍ الحفظ..."
                      : "Saving..."
                    : existingDuplicate
                      ? ar
                        ? "فتح الملف المحفوظ"
                        : "Open Existing Dataset"
                      : ar
                        ? "اعتماد وتحليل الآن"
                        : "Confirm & Analyze"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
