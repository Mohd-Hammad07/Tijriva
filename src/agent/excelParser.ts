import * as XLSX from "xlsx";
import type {
  ImportAuditSummary,
  NormalizedWorkbookRow,
  ParsedWorkbook,
  SheetPreviewData,
  SkippedRowDetail,
  SkippedRowReasonCode,
  WorkbookMapping,
} from "./types";

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Convert Arabic/Persian numerals to ASCII digits. */
export function normalizeDigits(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const idxAr = ARABIC_DIGITS.indexOf(ch);
    if (idxAr !== -1) {
      out += String(idxAr);
      continue;
    }
    const idxFa = EASTERN_ARABIC_DIGITS.indexOf(ch);
    if (idxFa !== -1) {
      out += String(idxFa);
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Treat spreadsheet cells strictly as inert text data:
 * neutralize leading formula/control triggers (=, +, -, @, tab, CR) on non-numeric strings.
 */
export function sanitizeSpreadsheetText(raw: unknown): {
  value: string;
  neutralized: boolean;
} {
  if (raw === null || raw === undefined) return { value: "", neutralized: false };
  const s = String(raw).trim();
  if (!s) return { value: "", neutralized: false };

  // Strip control whitespace prefixes first
  const noCtrl = s.replace(/^[\t\r\n]+/, "");
  const hadCtrl = noCtrl.length !== s.length;

  // Formula-like text check: starts with '=', '@', or starts with '+' / '-' followed by non-digit (e.g. +cmd|..., -2+3...)
  const looksLikeFormula =
    noCtrl.startsWith("=") ||
    noCtrl.startsWith("@") ||
    (/^[+-]/.test(noCtrl) && !/^[+-]?\d+(\.\d+)?$/.test(noCtrl));

  if (looksLikeFormula) {
    const cleaned = noCtrl.replace(/^[=+\-@]+/, "").trim() || "text";
    return { value: cleaned, neutralized: true };
  }

  return { value: noCtrl, neutralized: hadCtrl };
}

/** Neutralize CSV formula injection on export. */
export function escapeCsvCellSecure(raw: unknown): string {
  const s = String(raw ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isValidYmd(year: number, month: number, day: number): boolean {
  if (year < 2000 || year > 2099 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

/**
 * Normalize Excel serial dates, JS Date objects, ISO dates, DD/MM/YYYY, and Arabic-digit dates.
 */
export function parseSpreadsheetDate(raw: unknown): {
  status: "missing" | "invalid" | "ok";
  isoDate?: string;
} {
  if (raw === null || raw === undefined) return { status: "missing" };

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return { status: "invalid" };
    const y = raw.getUTCFullYear();
    const m = raw.getUTCMonth() + 1;
    const d = raw.getUTCDate();
    if (!isValidYmd(y, m, d)) return { status: "invalid" };
    return { status: "ok", isoDate: `${y}-${pad2(m)}-${pad2(d)}` };
  }

  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw < 36526 || raw > 73050) {
      return { status: "invalid" };
    }
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (Number.isNaN(d.getTime())) return { status: "invalid" };
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    if (!isValidYmd(y, m, day)) return { status: "invalid" };
    return { status: "ok", isoDate: `${y}-${pad2(m)}-${pad2(day)}` };
  }

  const trimmed = normalizeDigits(String(raw)).trim();
  if (!trimmed) return { status: "missing" };
  if (trimmed.startsWith("=") || trimmed.startsWith("@")) {
    return { status: "invalid" };
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (isValidYmd(y, m, day)) {
      return { status: "ok", isoDate: `${y}-${pad2(m)}-${pad2(day)}` };
    }
    return { status: "invalid" };
  }

  // DD/MM/YYYY or DD-MM-YYYY (Saudi POS standard day-first if unambiguous or <=12)
  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    const y = Number(dmy[3]);
    // Prefer DD/MM/YYYY unless second > 12 (then MM/DD/YYYY)
    const m = second > 12 ? first : second;
    const day = second > 12 ? second : first;
    if (isValidYmd(y, m, day)) {
      return { status: "ok", isoDate: `${y}-${pad2(m)}-${pad2(day)}` };
    }
    return { status: "invalid" };
  }

  // Numeric string Excel serial
  if (/^\d{5}(?:\.\d+)?$/.test(trimmed)) {
    return parseSpreadsheetDate(Number(trimmed));
  }

  const parsedTs = Date.parse(trimmed);
  if (!Number.isNaN(parsedTs)) {
    const d = new Date(parsedTs);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    if (isValidYmd(y, m, day)) {
      return { status: "ok", isoDate: `${y}-${pad2(m)}-${pad2(day)}` };
    }
  }

  return { status: "invalid" };
}

/**
 * Parse numeric values carefully, distinguishing BLANK ("missing") vs GENUINE ZERO (0) vs INVALID.
 */
export function parseOptionalNumber(raw: unknown): {
  status: "missing" | "invalid" | "ok";
  value?: number;
} {
  if (raw === null || raw === undefined) return { status: "missing" };
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? { status: "ok", value: raw } : { status: "invalid" };
  }

  const normalized = normalizeDigits(String(raw)).trim();
  if (!normalized) return { status: "missing" };
  if (/^(na|n\/a|none|null|unknown|-|—|غير معروف|فارغ)$/i.test(normalized)) {
    return { status: "missing" };
  }
  if (normalized.startsWith("=")) return { status: "invalid" };

  const cleaned = normalized
    .replace(/SAR|ريال سعودي|ريال|ر\.س|[,_\s]/gi, "")
    .replace(/٬/g, "")
    .replace(/٫/g, ".");

  if (!cleaned) return { status: "missing" };
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return { status: "invalid" };
  return { status: "ok", value: num };
}

function scoreHeaderMatch(header: string, patterns: string[]): number {
  const norm = header.toLowerCase().trim();
  if (!norm) return 0;
  let best = 0;
  for (const p of patterns) {
    const lp = p.toLowerCase();
    if (norm === lp) best = Math.max(best, 100);
    else if (norm.includes(lp)) best = Math.max(best, 50 + lp.length);
  }
  return best;
}

/**
 * Suggest column mappings using English & Arabic café/POS headers,
 * cleanly distinguishing unit cost vs. total direct cost.
 */
export function suggestExcelMappings(headers: string[]): WorkbookMapping {
  const pickBest = (patterns: string[], excluded: Set<string>): string => {
    let bestHeader = "";
    let bestScore = 0;
    for (const h of headers) {
      if (excluded.has(h)) continue;
      const score = scoreHeaderMatch(h, patterns);
      if (score > bestScore) {
        bestScore = score;
        bestHeader = h;
      }
    }
    return bestHeader;
  };

  const used = new Set<string>();

  const date = pickBest(
    [
      "business date",
      "sale date",
      "order date",
      "transaction date",
      "date",
      "تاريخ البيع",
      "التاريخ",
      "تاريخ",
    ],
    used
  );
  if (date) used.add(date);

  const product = pickBest(
    [
      "item name",
      "product name",
      "product",
      "item",
      "menu item",
      "sku",
      "اسم الصنف",
      "اسم المنتج",
      "الصنف",
      "المنتج",
      "منتج",
    ],
    used
  );
  if (product) used.add(product);

  const sales = pickBest(
    [
      "net sales",
      "total sales",
      "gross sales",
      "sales",
      "revenue",
      "total revenue",
      "amount",
      "إجمالي المبيعات",
      "صافي المبيعات",
      "المبيعات",
      "مبيعات",
      "الإيرادات",
      "إيراد",
    ],
    used
  );
  if (sales) used.add(sales);

  const unitCostHeader = pickBest(
    [
      "unit cost",
      "cost per unit",
      "unit_cost",
      "تكلفة الوحدة",
      "التكلفة للوحدة",
      "سعر التكلفة",
    ],
    used
  );
  const totalCostHeader = pickBest(
    [
      "total cost",
      "direct cost",
      "cogs & packaging",
      "cogs",
      "total direct cost",
      "cost",
      "إجمالي التكلفة",
      "التكلفة المباشرة",
      "التكلفة",
      "تكلفة",
    ],
    used
  );

  let cost = "";
  let costBasis: "total" | "unit" = "total";
  if (unitCostHeader && (!totalCostHeader || unitCostHeader === totalCostHeader)) {
    cost = unitCostHeader;
    costBasis = "unit";
  } else if (totalCostHeader) {
    cost = totalCostHeader;
    costBasis = "total";
  }
  if (cost) used.add(cost);

  const quantity = pickBest(
    [
      "qty sold",
      "quantity",
      "qty",
      "units sold",
      "units",
      "الكمية",
      "كمية",
      "العدد",
    ],
    used
  );
  if (quantity) used.add(quantity);

  const opex = pickBest(
    [
      "operating expense",
      "operating expenses",
      "opex",
      "overhead",
      "payroll & rent",
      "المصاريف التشغيلية",
      "مصروفات تشغيلية",
      "مصاريف تشغيل",
    ],
    used
  );
  if (opex) used.add(opex);

  const category = pickBest(
    ["category", "department", "group", "الفئة", "التصنيف", "القسم"],
    used
  );

  return {
    date,
    product,
    quantity,
    sales,
    cost,
    costBasis,
    category,
    opex,
  };
}

function formatPreviewCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val);
}

function buildSheetPreview(sheetName: string, sheet: XLSX.WorkSheet): SheetPreviewData | null {
  const ref = sheet["!ref"];
  if (!ref) return null;

  const range = XLSX.utils.decode_range(ref);
  let headerRowIdx = -1;
  let maxNonEmptyInHeader = 0;

  // Locate header row (first non-empty row with >= 2 filled cells, fallback first non-empty row)
  for (let r = range.s.r; r <= Math.min(range.e.r, range.s.r + 10); r++) {
    let nonEmpty = 0;
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.v !== undefined && cell.v !== null && String(cell.v).trim() !== "") {
        nonEmpty++;
      }
    }
    if (nonEmpty > 0 && headerRowIdx === -1) {
      headerRowIdx = r;
      maxNonEmptyInHeader = nonEmpty;
    }
    if (nonEmpty >= 2 && nonEmpty > maxNonEmptyInHeader) {
      headerRowIdx = r;
      maxNonEmptyInHeader = nonEmpty;
      break;
    }
  }

  if (headerRowIdx === -1) return null;

  let neutralizedCount = 0;
  const seenHeaderNames = new Map<string, number>();
  const headers: string[] = [];

  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = sheet[XLSX.utils.encode_cell({ r: headerRowIdx, c })];
    const safe = sanitizeSpreadsheetText(cell?.v);
    if (safe.neutralized) neutralizedCount++;
    const base = safe.value || `Column ${c - range.s.c + 1}`;
    const prevCount = seenHeaderNames.get(base) || 0;
    seenHeaderNames.set(base, prevCount + 1);
    headers.push(prevCount > 0 ? `${base} (${prevCount + 1})` : base);
  }

  const rawRows: { rowNumber: number; values: Record<string, unknown> }[] = [];

  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
    const obj: Record<string, unknown> = {};
    let hasContent = false;

    for (let c = range.s.c; c <= range.e.c; c++) {
      const colName = headers[c - range.s.c];
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      const rawVal = cell ? cell.v : "";

      if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== "") {
        hasContent = true;
      }

      if (typeof rawVal === "string") {
        const sanitized = sanitizeSpreadsheetText(rawVal);
        if (sanitized.neutralized) neutralizedCount++;
        obj[colName] = sanitized.value;
      } else {
        obj[colName] = rawVal ?? "";
      }
    }

    if (hasContent) {
      rawRows.push({
        rowNumber: r + 1, // 1-based Excel row number
        values: obj,
      });
    }
  }

  if (rawRows.length === 0) return null;

  const previewRows = rawRows.slice(0, 8).map((row) => {
    const cells: Record<string, string> = {};
    for (const h of headers) {
      cells[h] = formatPreviewCell(row.values[h]);
    }
    return { rowNumber: row.rowNumber, cells };
  });

  return {
    sheetName,
    headers,
    headerRowNumber: headerRowIdx + 1,
    rawRows,
    totalRawRows: rawRows.length,
    previewRows,
    suggestedMapping: suggestExcelMappings(headers),
    formulasNeutralizedCount: neutralizedCount,
  };
}

/**
 * Parse an uploaded .xlsx, .xls, or .csv buffer cleanly without VBA macro or formula execution.
 * Decodes CSV buffers as UTF-8 so Arabic headers & items never suffer Latin-1 mojibake.
 */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileName: string
): ParsedWorkbook {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const lower = fileName.toLowerCase();
  const isCsv = lower.endsWith(".csv");

  const readOpts: XLSX.ParsingOptions = {
    cellDates: true,
    cellFormula: false,
    cellHTML: false,
    bookVBA: false,
  };

  let workbook: XLSX.WorkBook;
  if (isCsv) {
    const utf8Text = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
    workbook = XLSX.read(utf8Text, { ...readOpts, type: "string", raw: true });
  } else {
    workbook = XLSX.read(bytes, { ...readOpts, type: "array", raw: true });
  }

  const sheets: Record<string, SheetPreviewData> = {};
  const validSheetNames: string[] = [];

  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    if (!ws) continue;
    const built = buildSheetPreview(name, ws);
    if (built) {
      sheets[name] = built;
      validSheetNames.push(name);
    }
  }

  return {
    fileName,
    fileType: isCsv ? "csv" : "xlsx",
    sheetNames: validSheetNames,
    sheets,
    defaultSheet: validSheetNames[0] || "",
  };
}

function makeSkippedReason(
  code: SkippedRowReasonCode
): { reason_en: string; reason_ar: string } {
  switch (code) {
    case "missing_date":
      return {
        reason_en: "Date cell is blank.",
        reason_ar: "حقل التاريخ فارغ.",
      };
    case "invalid_date":
      return {
        reason_en: "Date format could not be parsed cleanly.",
        reason_ar: "صيغة التاريخ غير صالحة.",
      };
    case "missing_product":
      return {
        reason_en: "Product name is blank.",
        reason_ar: "اسم المنتج أو الصنف فارغ.",
      };
    case "missing_sales":
      return {
        reason_en: "Sales amount is blank.",
        reason_ar: "قيمة المبيعات فارغة.",
      };
    case "invalid_sales":
      return {
        reason_en: "Sales amount is not a valid non-negative number.",
        reason_ar: "قيمة المبيعات ليست رقماً موجباً صالحاً.",
      };
    case "invalid_cost":
      return {
        reason_en: "Direct cost contains unreadable non-numeric text.",
        reason_ar: "قيمة التكلفة غير رقمية ولا يمكن قراءتها.",
      };
    case "invalid_quantity":
      return {
        reason_en: "Quantity must be a positive number.",
        reason_ar: "الكمية يجب أن تكون رقماً موجباً.",
      };
  }
}

/** Deterministic fast 64-bit string fingerprint usable cleanly in browser + Node without external crypto deps. */
export function computeDeterministicFingerprint(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (code + i) & 0xffff;
    h2 = Math.imul(h2, 0x01000193);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0")
  );
}

/**
 * Normalize rows from a selected worksheet using explicit mappings.
 * - Preserves identical legitimate transactions within the sheet.
 * - Preserves genuine zero costs (cost: 0, costKnown: true).
 * - Leaves blank costs strictly unknown (cost: null, costKnown: false).
 * - Multiplies unit cost * quantity when costBasis === "unit".
 */
export function normalizeWorkbookSheet(
  sheet: SheetPreviewData,
  fileName: string,
  mapping: WorkbookMapping
): {
  rows: NormalizedWorkbookRow[];
  audit: ImportAuditSummary;
} {
  const accepted: NormalizedWorkbookRow[] = [];
  const skippedRows: SkippedRowDetail[] = [];

  let unknownCostCount = 0;
  let zeroCostCount = 0;
  let zeroSalesCount = 0;
  let hasOperatingExpenses = false;

  for (const rawRow of sheet.rawRows) {
    const v = rawRow.values;

    const dateRes = mapping.date
      ? parseSpreadsheetDate(v[mapping.date])
      : { status: "missing" as const };
    if (dateRes.status === "missing" || !dateRes.isoDate) {
      const msg = makeSkippedReason("missing_date");
      skippedRows.push({
        rowNumber: rawRow.rowNumber,
        reasonCode: "missing_date",
        ...msg,
        rawSnippet: String(v[mapping.product] ?? "").slice(0, 48),
      });
      continue;
    }
    if (dateRes.status === "invalid") {
      const msg = makeSkippedReason("invalid_date");
      skippedRows.push({
        rowNumber: rawRow.rowNumber,
        reasonCode: "invalid_date",
        ...msg,
        rawSnippet: `${String(v[mapping.date] ?? "").slice(0, 24)}`,
      });
      continue;
    }

    const safeProd = mapping.product
      ? sanitizeSpreadsheetText(v[mapping.product])
      : { value: "", neutralized: false };
    const product = safeProd.value;
    if (!product) {
      const msg = makeSkippedReason("missing_product");
      skippedRows.push({
        rowNumber: rawRow.rowNumber,
        reasonCode: "missing_product",
        ...msg,
        rawSnippet: dateRes.isoDate,
      });
      continue;
    }

    const salesRes = mapping.sales
      ? parseOptionalNumber(v[mapping.sales])
      : { status: "missing" as const };
    if (salesRes.status === "missing") {
      const msg = makeSkippedReason("missing_sales");
      skippedRows.push({
        rowNumber: rawRow.rowNumber,
        reasonCode: "missing_sales",
        ...msg,
        rawSnippet: `${dateRes.isoDate} · ${product}`.slice(0, 48),
      });
      continue;
    }
    if (
      salesRes.status === "invalid" ||
      salesRes.value === undefined ||
      salesRes.value < 0
    ) {
      const msg = makeSkippedReason("invalid_sales");
      skippedRows.push({
        rowNumber: rawRow.rowNumber,
        reasonCode: "invalid_sales",
        ...msg,
        rawSnippet: `${product}: ${String(v[mapping.sales] ?? "")}`.slice(0, 48),
      });
      continue;
    }

    let quantity = 1;
    if (mapping.quantity) {
      const qtyRes = parseOptionalNumber(v[mapping.quantity]);
      if (qtyRes.status === "invalid" || (qtyRes.status === "ok" && (qtyRes.value ?? 0) <= 0)) {
        const msg = makeSkippedReason("invalid_quantity");
        skippedRows.push({
          rowNumber: rawRow.rowNumber,
          reasonCode: "invalid_quantity",
          ...msg,
          rawSnippet: `${product}: ${String(v[mapping.quantity] ?? "")}`.slice(0, 48),
        });
        continue;
      }
      if (qtyRes.status === "ok" && qtyRes.value !== undefined) {
        quantity = qtyRes.value;
      }
    }

    let cost: number | null = null;
    let costKnown = false;
    if (mapping.cost) {
      const costRes = parseOptionalNumber(v[mapping.cost]);
      if (costRes.status === "invalid" || (costRes.status === "ok" && (costRes.value ?? 0) < 0)) {
        const msg = makeSkippedReason("invalid_cost");
        skippedRows.push({
          rowNumber: rawRow.rowNumber,
          reasonCode: "invalid_cost",
          ...msg,
          rawSnippet: `${product}: ${String(v[mapping.cost] ?? "")}`.slice(0, 48),
        });
        continue;
      }
      if (costRes.status === "ok" && costRes.value !== undefined) {
        costKnown = true;
        const computed =
          mapping.costBasis === "unit"
            ? costRes.value * quantity
            : costRes.value;
        cost = round2(computed);
        if (cost === 0) zeroCostCount++;
      } else {
        unknownCostCount++;
      }
    } else {
      unknownCostCount++;
    }

    let opex: number | null = null;
    if (mapping.opex) {
      const opexRes = parseOptionalNumber(v[mapping.opex]);
      if (opexRes.status === "ok" && opexRes.value !== undefined && opexRes.value >= 0) {
        opex = round2(opexRes.value);
        hasOperatingExpenses = true;
      }
    }

    const category = mapping.category
      ? sanitizeSpreadsheetText(v[mapping.category]).value || "General"
      : "General";

    const revenue = round2(salesRes.value);
    if (revenue === 0) zeroSalesCount++;

    accepted.push({
      date: dateRes.isoDate,
      product,
      category,
      quantity,
      revenue,
      cost,
      costKnown,
      opex,
      sourceFile: fileName,
      sheetName: sheet.sheetName,
      sourceRowNumber: rawRow.rowNumber,
    });
  }

  const fingerprintPayload = JSON.stringify({
    fileName,
    sheetName: sheet.sheetName,
    costBasis: mapping.costBasis,
    rows: accepted.map((r) => [
      r.sourceRowNumber,
      r.date,
      r.product,
      r.quantity,
      r.revenue,
      r.cost,
      r.opex,
    ]),
  });

  return {
    rows: accepted,
    audit: {
      fileName,
      sheetName: sheet.sheetName,
      costBasis: mapping.costBasis,
      totalCandidateRows: sheet.rawRows.length,
      acceptedCount: accepted.length,
      skippedCount: skippedRows.length,
      skippedRows,
      unknownCostCount,
      zeroCostCount,
      zeroSalesCount,
      hasOperatingExpenses,
      formulasNeutralizedCount: sheet.formulasNeutralizedCount,
      fingerprint: computeDeterministicFingerprint(fingerprintPayload),
    },
  };
}
