import {
  escapeCsvCellSecure,
  normalizeWorkbookSheet,
  parseSpreadsheetBuffer,
  suggestExcelMappings,
} from "@/agent/excelParser";
import type {
  ImportAuditSummary,
  NormalizedWorkbookRow,
  ParsedWorkbook,
  SheetPreviewData,
  WorkbookMapping,
} from "@/agent/types";
import type {
  ColumnMapping,
  ParsedSpreadsheet,
  QualityReport,
  SaleRow,
} from "@/types/tijriva";

export async function parsePosWorkbook(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}

/** Backwards-compatible wrapper used by simple helpers. */
export async function parsePosFile(file: File): Promise<ParsedSpreadsheet> {
  const wb = await parsePosWorkbook(file);
  const first = wb.sheets[wb.defaultSheet];
  if (!first) {
    return { headers: [], rows: [], sheetName: "" };
  }
  return {
    headers: first.headers,
    rows: first.rawRows.map((r) => r.values),
    sheetName: first.sheetName,
  };
}

export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const m = suggestExcelMappings(headers);
  return {
    date: m.date,
    product: m.product,
    revenue: m.sales,
    cost: m.cost,
    costBasis: m.costBasis,
    category: m.category,
    quantity: m.quantity,
    opex: m.opex,
  };
}

export function toWorkbookMapping(colMap: ColumnMapping): WorkbookMapping {
  return {
    date: colMap.date,
    product: colMap.product,
    sales: colMap.revenue,
    cost: colMap.cost,
    costBasis: colMap.costBasis || "total",
    category: colMap.category,
    quantity: colMap.quantity,
    opex: colMap.opex || "",
  };
}

export function normalizeSheetPreview(
  sheet: SheetPreviewData,
  fileName: string,
  colMap: ColumnMapping
): {
  rows: NormalizedWorkbookRow[];
  saleRows: SaleRow[];
  audit: ImportAuditSummary;
} {
  const res = normalizeWorkbookSheet(sheet, fileName, toWorkbookMapping(colMap));
  const saleRows: SaleRow[] = res.rows.map((r) => ({
    date: r.date,
    product: r.product,
    category: r.category,
    quantity: r.quantity,
    revenue: r.revenue,
    cost: r.cost,
    costKnown: r.costKnown,
    opex: r.opex,
    sourceFile: r.sourceFile,
    sheetName: r.sheetName,
    sourceRowNumber: r.sourceRowNumber,
  }));
  return { rows: res.rows, saleRows, audit: res.audit };
}

export function evaluateSheetQuality(
  sheet: SheetPreviewData | undefined,
  fileName: string,
  colMap: ColumnMapping
): { report: QualityReport; previewAudit: ImportAuditSummary } | null {
  if (!sheet) return null;
  const { audit } = normalizeSheetPreview(sheet, fileName, colMap);

  const seen = new Set<string>();
  let identicalLines = 0;
  for (const r of sheet.rawRows) {
    const sig = `${String(r.values[colMap.date] ?? "")}|${String(r.values[colMap.product] ?? "")}|${String(r.values[colMap.revenue] ?? "")}|${String(r.values[colMap.cost] ?? "")}`;
    if (seen.has(sig)) identicalLines++;
    seen.add(sig);
  }

  return {
    report: {
      dupes: identicalLines,
      missing: audit.unknownCostCount + audit.skippedCount,
      badDates: audit.skippedRows.filter(
        (s) => s.reasonCode === "invalid_date" || s.reasonCode === "missing_date"
      ).length,
      totalRows: audit.totalCandidateRows,
    },
    previewAudit: audit,
  };
}

export function rowsToCsv(rows: SaleRow[]): string {
  const header = "date,product,category,quantity,revenue,cost,sheet,row_number";
  const lines = rows.map((r) =>
    [
      escapeCsvCellSecure(r.date),
      escapeCsvCellSecure(r.product),
      escapeCsvCellSecure(r.category),
      r.quantity,
      r.revenue,
      r.costKnown === false || r.cost === null ? "" : r.cost,
      escapeCsvCellSecure(r.sheetName || ""),
      r.sourceRowNumber ?? "",
    ].join(",")
  );
  return [header, ...lines].join("\n");
}

export function downloadCsv(content: string, filename: string): void {
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export type { ParsedWorkbook, SheetPreviewData, ImportAuditSummary };
