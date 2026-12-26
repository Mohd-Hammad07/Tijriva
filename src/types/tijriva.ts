import type {
  ActiveProviderKind,
  AgentChartSpec as _AgentChartSpec,
  ImportAuditSummary,
  NormalizedWorkbookRow,
  ParsedWorkbook,
  SourceCitation,
  WorkbookInsights,
} from "@/agent/types";

export type Lang = "en" | "ar";

export type WorkspaceTab =
  | "overview"
  | "products"
  | "sentinel"
  | "seasons"
  | "advisor";

export type ModalType = "upload" | "connector" | "auth" | null;

export type BillingCycle = "monthly" | "annual";

export type ConfidenceLevel = "High" | "Medium" | "Low";

export type AlertSeverity = "high" | "medium" | "low";

export interface SaleRow {
  date: string;
  product: string;
  category: string;
  quantity: number;
  revenue: number;
  cost: number | null;
  costKnown?: boolean;
  opex?: number | null;
  sourceFile?: string;
  sheetName?: string;
  sourceRowNumber?: number;
}

export interface MonthMetric {
  month: string;
  label_en: string;
  label_ar: string;
  revenue: number;
  cost: number;
  netProfit: number;
  grossProfit?: number | null;
  unknownCostRows?: number;
}

export interface ProductMetric {
  product: string;
  category: string;
  quantity: number;
  revenue: number;
  cost: number;
  profit: number;
  margin: number;
  costKnownAll?: boolean;
  unknownCostRows?: number;
  zeroCostRows?: number;
  sourceRowNumbers?: number[];
}

export interface SentinelAlert {
  id: string;
  severity: AlertSeverity;
  isSample: boolean;
  title_en: string;
  title_ar: string;
  impact_en: string;
  impact_ar: string;
  action_en: string;
  action_ar: string;
  source: string;
}

export interface ComputedMetrics {
  totalRevenue: number;
  grossProfit: number | null;
  grossMarginPct: number | null;
  hasOperatingExpenses: boolean;
  netProfit: number | null;
  marginPct: number | null;
  breakEvenMonthly: number;
  months: MonthMetric[];
  products: ProductMetric[];
  alerts: SentinelAlert[];
  confidence: ConfidenceLevel;
  dateRange: string;
  rowCount: number;
  insights: WorkbookInsights;
}

export interface AdvisorChartSeries {
  key: string;
  label: string;
  color: string;
  kind?: "bar" | "line" | "area";
}

export type AdvisorChartSpec = NonNullable<_AgentChartSpec>;

export interface AdvisorSuggestion {
  id: string;
  title: string;
  action: string;
  sarImpact: string;
  confidence: ConfidenceLevel;
  requiresApproval: boolean;
}

export interface AdvisorAgentResult {
  answer: string;
  suggestions: AdvisorSuggestion[];
  chartSpec?: AdvisorChartSpec;
  toolsUsed: string[];
  mode: ActiveProviderKind;
  modelName?: string;
  providerUnavailableReason?: string;
  citation?: SourceCitation;
}

export interface ChatMessage {
  id: string;
  role: "user" | "advisor";
  text: string;
  trace?: string;
  mode?: ActiveProviderKind;
  modelName?: string;
  providerUnavailableReason?: string;
  isStreaming?: boolean;
  statusText?: string;
  toolsUsed?: string[];
  suggestions?: AdvisorSuggestion[];
  chartSpec?: AdvisorChartSpec;
  citation?: SourceCitation;
}

export interface ToastItem {
  id: string;
  text: string;
  tone: "teal" | "coral" | "navy";
}

export interface ColumnMapping {
  date: string;
  product: string;
  revenue: string;
  cost: string;
  costBasis: "total" | "unit";
  category: string;
  quantity: string;
  opex: string;
}

export interface QualityReport {
  dupes: number;
  missing: number;
  badDates: number;
  totalRows: number;
}

export interface ParsedSpreadsheet {
  headers: string[];
  rows: Record<string, unknown>[];
  sheetName: string;
}

export interface SavedDatasetMeta {
  id: string;
  sourceName: string;
  fileName: string;
  sheetName: string;
  contentFingerprint: string;
  acceptedRows: number;
  skippedRows: number;
  unknownCostRows: number;
  zeroCostRows: number;
  hasOperatingExpenses: boolean;
  createdAt: string;
  auditSummary?: ImportAuditSummary | null;
}

export type {
  NormalizedWorkbookRow,
  ImportAuditSummary,
  ParsedWorkbook,
  SourceCitation,
  WorkbookInsights,
};

export interface ConnectorItem {
  name: string;
  note_en: string;
  note_ar: string;
}

export interface ConnectorGroup {
  group_en: string;
  group_ar: string;
  items: ConnectorItem[];
}

export type ReportJobStatus = "queued" | "generating" | "ready" | "failed";

export interface DatasetReportJob {
  id: string;
  datasetId: string;
  userId: string;
  lang: Lang;
  skippedRowCount: number;
  status: ReportJobStatus;
  attemptCount: number;
  maxAttempts: number;
  leaseExpiresAt: string | null;
  provider: string | null;
  modelName: string | null;
  lastError: string | null;
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface ReportSectionBlock {
  heading: string;
  body: string;
  sourceRows: number[];
}

export interface ReportSourceRowRef {
  rowNumber: number;
  date: string;
  product: string;
  quantity: number;
  sales: number;
  cost: number | null;
  costKnown: boolean;
  grossProfit: number | null;
}

export interface GeneratedDatasetReport {
  id: string;
  datasetId: string;
  jobId: string;
  userId: string;
  lang: Lang;
  provider: "gemini" | "ollama";
  modelName: string;
  title: string;
  summary: string;
  metadata: {
    fileName: string;
    sheetName: string;
    dateRange: string;
    acceptedRowCount: number;
    skippedRowCount: number;
    knownCostRows: number;
    unknownCostRows: number;
    zeroCostRows: number;
  };
  verifiedFacts: Partial<WorkbookInsights> & {
    totalSales: number;
    grossProfit: number | null;
    grossMarginPct: number | null;
    hasOperatingExpenses: boolean;
    totalOpex: number | null;
    netProfit: number | null;
    netMarginPct: number | null;
  };
  sections: {
    overview: ReportSectionBlock;
    leadingProducts: ReportSectionBlock;
    marginAndProfit: ReportSectionBlock;
    periodChanges: ReportSectionBlock;
    dataQuality: ReportSectionBlock;
    whatToCheckNext: ReportSectionBlock | null;
  };
  sourceRowRefs: ReportSourceRowRef[];
  toolsUsed: string[];
  validationPassed: boolean;
  createdAt: string;
  updatedAt: string;
}
