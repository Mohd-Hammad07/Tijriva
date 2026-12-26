export type AgentLang = "en" | "ar";

export type CostBasis = "total" | "unit";

export interface WorkbookMapping {
  date: string;
  product: string;
  quantity: string;
  sales: string;
  cost: string;
  costBasis: CostBasis;
  category: string;
  opex: string;
}

export interface SheetPreviewData {
  sheetName: string;
  headers: string[];
  /** 1-based Excel row number where headers live (typically 1). */
  headerRowNumber: number;
  rawRows: {
    rowNumber: number;
    values: Record<string, unknown>;
  }[];
  totalRawRows: number;
  previewRows: {
    rowNumber: number;
    cells: Record<string, string>;
  }[];
  suggestedMapping: WorkbookMapping;
  formulasNeutralizedCount: number;
}

export interface ParsedWorkbook {
  fileName: string;
  fileType: "xlsx" | "csv";
  sheetNames: string[];
  sheets: Record<string, SheetPreviewData>;
  defaultSheet: string;
}

export type SkippedRowReasonCode =
  | "missing_date"
  | "invalid_date"
  | "missing_product"
  | "missing_sales"
  | "invalid_sales"
  | "invalid_cost"
  | "invalid_quantity";

export interface SkippedRowDetail {
  rowNumber: number;
  reasonCode: SkippedRowReasonCode;
  reason_en: string;
  reason_ar: string;
  rawSnippet: string;
}

export interface NormalizedWorkbookRow {
  date: string;
  product: string;
  category: string;
  quantity: number;
  revenue: number;
  /** Direct total cost for the row (`null` when source cost cell was blank/unknown). */
  cost: number | null;
  costKnown: boolean;
  /** Operating expense for the row if mapped & numeric; otherwise `null`. */
  opex: number | null;
  sourceFile: string;
  sheetName: string;
  sourceRowNumber: number;
}

export interface ImportAuditSummary {
  fileName: string;
  sheetName: string;
  costBasis: CostBasis;
  totalCandidateRows: number;
  acceptedCount: number;
  skippedCount: number;
  skippedRows: SkippedRowDetail[];
  unknownCostCount: number;
  zeroCostCount: number;
  zeroSalesCount: number;
  hasOperatingExpenses: boolean;
  formulasNeutralizedCount: number;
  fingerprint: string;
}

export interface MonthFinancialSummary {
  month: string;
  label_en: string;
  label_ar: string;
  revenue: number;
  knownCostRevenue: number;
  knownCostTotal: number;
  grossProfitOnKnownCost: number | null;
  grossMarginPctOnKnownCost: number | null;
  opexTotal: number | null;
  netProfit: number | null;
  rowCount: number;
  unknownCostRows: number;
  distinctDates: number;
}

export interface ProductFinancialSummary {
  product: string;
  category: string;
  quantity: number;
  revenue: number;
  knownCostRevenue: number;
  knownCostTotal: number;
  grossProfitOnKnownCost: number | null;
  grossMarginPctOnKnownCost: number | null;
  unknownCostRows: number;
  zeroCostRows: number;
  rowCount: number;
  sourceRowNumbers: number[];
}

export interface MomChangeSummary {
  comparable: boolean;
  fromMonth?: string;
  toMonth?: string;
  deltaSar?: number;
  deltaPct?: number;
  reason_en: string;
  reason_ar: string;
}

export interface WorkbookInsights {
  sourceName: string;
  sheetName: string;
  dateRange: string;
  availableYears: string[];
  rowCount: number;
  totalSales: number;
  knownCostRevenue: number;
  totalKnownDirectCost: number;
  grossProfit: number | null;
  grossMarginPct: number | null;
  unknownCostRows: number;
  zeroCostRows: number;
  costCoveragePct: number;
  hasOperatingExpenses: boolean;
  totalOpex: number | null;
  netProfit: number | null;
  netMarginPct: number | null;
  netProfitUnavailableReason_en: string;
  netProfitUnavailableReason_ar: string;
  topProductByRevenue: {
    product: string;
    revenue: number;
    rowCount: number;
  } | null;
  topProductByGrossProfit: {
    product: string;
    grossProfit: number;
    grossMarginPct: number;
  } | null;
  largestMomChange: MomChangeSummary;
  months: MonthFinancialSummary[];
  products: ProductFinancialSummary[];
  confidence: "High" | "Medium" | "Low";
  missingDataNotes_en: string[];
  missingDataNotes_ar: string[];
}

export interface SourceCitation {
  fileName: string;
  sheetName: string;
  dateRange: string;
  contributingRows: number;
  rowNumbersSample: number[];
  matchedRows: NormalizedWorkbookRow[];
}

export interface ConversationTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AgentToolCallRecord {
  tool: string;
  args: Record<string, unknown>;
}

export type ActiveProviderKind = "ollama" | "gemini" | "fallback";

export interface AgentChartSeries {
  key: string;
  label: string;
  color: string;
  kind?: "bar" | "line" | "area";
}

export interface AgentChartSpec {
  type: "bar" | "line" | "composed" | "area";
  title: string;
  subtitle?: string;
  xKey: string;
  unit?: string;
  series: AgentChartSeries[];
  data: Record<string, string | number>[];
}

export interface AgentAnalysisResponse {
  answer: string;
  lang: AgentLang;
  provider: ActiveProviderKind;
  modelName?: string;
  providerUnavailableReason?: string;
  toolsUsed: string[];
  citation: SourceCitation;
  chartSpec?: AgentChartSpec;
  suggestions: {
    id: string;
    title: string;
    action: string;
    sarImpact: string;
    confidence: "High" | "Medium" | "Low";
    requiresApproval: boolean;
  }[];
}
