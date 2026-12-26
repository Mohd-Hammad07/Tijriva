import { computeWorkbookInsights } from "@/agent/calculations";
import { analyzeWorkbookQuestion, detectQuestionLang } from "@/agent/orchestrator";
import { formatReportAsAdvisorContext } from "@/agent/reportGenerator";
import type {
  ConversationTurn,
  ImportAuditSummary,
  NormalizedWorkbookRow,
} from "@/agent/types";
import { SAMPLE_ROWS } from "@/data/sampleCafeData";
import { toNormalizedRows } from "@/lib/metrics";
import { WORKSPACE_LIMITS } from "@/lib/rateLimit";
import type { ReportStoreDriver } from "@/lib/reportRepository";
import {
  computeServerDatasetFingerprint,
  type DatasetStoreDriver,
} from "@/lib/workspaceRepository";
import type { Lang } from "@/types/tijriva";

export interface HttpResult<T = unknown> {
  status: number;
  body: T;
}

function sanitizeIncomingRows(
  rawRows: unknown[],
  fallbackFileName: string,
  fallbackSheetName: string
): NormalizedWorkbookRow[] {
  const out: NormalizedWorkbookRow[] = [];
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i];
    if (!r || typeof r !== "object") continue;
    const obj = r as Record<string, unknown>;
    const date = String(obj.date || "").slice(0, 10);
    const product = String(obj.product || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !product) continue;

    const quantity = Number(obj.quantity);
    const revenue = Number(obj.revenue);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;
    if (!Number.isFinite(revenue) || revenue < 0) continue;

    const costKnown =
      Boolean(obj.costKnown) &&
      obj.cost !== null &&
      obj.cost !== undefined &&
      Number.isFinite(Number(obj.cost)) &&
      Number(obj.cost) >= 0;
    const cost = costKnown ? Number(obj.cost) : null;

    const opexKnown =
      obj.opex !== null &&
      obj.opex !== undefined &&
      Number.isFinite(Number(obj.opex)) &&
      Number(obj.opex) >= 0;
    const opex = opexKnown ? Number(obj.opex) : null;

    const srcRow = Number(obj.sourceRowNumber);
    out.push({
      date,
      product,
      category: String(obj.category || "General").trim() || "General",
      quantity,
      revenue,
      cost,
      costKnown,
      opex,
      sourceFile: String(obj.sourceFile || fallbackFileName),
      sheetName: String(obj.sheetName || fallbackSheetName),
      sourceRowNumber: Number.isFinite(srcRow) && srcRow > 0 ? Math.round(srcRow) : i + 2,
    });
  }
  return out;
}

export async function handleCreateDatasetForUser(params: {
  userId: string;
  driver: DatasetStoreDriver;
  reportDriver?: ReportStoreDriver;
  reportLang?: Lang;
  body: {
    sourceName?: string;
    fileName?: string;
    sheetName?: string;
    costBasis?: "total" | "unit";
    lang?: Lang;
    rows?: unknown[];
    auditSummary?: Partial<ImportAuditSummary>;
  };
}): Promise<HttpResult> {
  const { userId, driver, reportDriver, body } = params;
  const targetLang: Lang =
    params.reportLang === "ar" || body.lang === "ar" ? "ar" : "en";
  const rawRows = Array.isArray(body.rows) ? body.rows : [];
  if (!rawRows.length) {
    return { status: 400, body: { error: "At least one valid normalized row is required." } };
  }
  if (rawRows.length > WORKSPACE_LIMITS.MAX_UPLOAD_ROWS) {
    return {
      status: 413,
      body: {
        error: `Upload exceeds maximum row limit of ${WORKSPACE_LIMITS.MAX_UPLOAD_ROWS} rows per dataset.`,
      },
    };
  }

  const fileName = String(body.fileName || "POS-Export.xlsx").trim().slice(0, 180);
  const sheetName = String(body.sheetName || "Sheet1").trim().slice(0, 120);
  const sourceName = String(body.sourceName || fileName).trim().slice(0, 180);
  const costBasis = body.costBasis === "unit" ? "unit" : "total";

  const rows = sanitizeIncomingRows(rawRows, fileName, sheetName);
  if (!rows.length) {
    return {
      status: 400,
      body: { error: "No valid sales rows survived server-side validation." },
    };
  }

  const fingerprint = computeServerDatasetFingerprint(
    fileName,
    sheetName,
    costBasis,
    rows
  );

  const duplicate = await driver.findDatasetByFingerprint(userId, fingerprint);
  if (duplicate) {
    const existingReport = reportDriver
      ? await reportDriver.getOwnedJobAndReport({
          datasetId: duplicate.id,
          userId,
        })
      : { job: null, report: null };
    return {
      status: 409,
      body: {
        error: `Repeat upload prevented: "${duplicate.fileName}" (${duplicate.sheetName}) is already saved in your workspace.`,
        duplicateDataset: duplicate,
        duplicateReportJob: existingReport.job,
        duplicateReport: existingReport.report,
      },
    };
  }

  const insights = computeWorkbookInsights(rows, {
    sourceName,
    sheetName,
    isSample: false,
  });

  const auditSummary: ImportAuditSummary = {
    fileName,
    sheetName,
    costBasis,
    totalCandidateRows: Number(body.auditSummary?.totalCandidateRows || rows.length),
    acceptedCount: rows.length,
    skippedCount: Number(body.auditSummary?.skippedCount || 0),
    skippedRows: Array.isArray(body.auditSummary?.skippedRows)
      ? body.auditSummary!.skippedRows.slice(0, 50)
      : [],
    unknownCostCount: insights.unknownCostRows,
    zeroCostCount: insights.zeroCostRows,
    zeroSalesCount: rows.filter((r) => r.revenue === 0).length,
    hasOperatingExpenses: insights.hasOperatingExpenses,
    formulasNeutralizedCount: Number(body.auditSummary?.formulasNeutralizedCount || 0),
    fingerprint,
  };

  const dataset = await driver.createDatasetWithRows({
    userId,
    sourceName,
    fileName,
    sheetName,
    costBasis,
    hasOperatingExpenses: insights.hasOperatingExpenses,
    acceptedRows: rows.length,
    skippedRows: auditSummary.skippedCount,
    unknownCostRows: insights.unknownCostRows,
    zeroCostRows: insights.zeroCostRows,
    fingerprint,
    auditSummary,
    rows,
  });

  const reportJob = reportDriver
    ? await reportDriver.enqueueJobIdempotent({
        datasetId: dataset.id,
        userId,
        lang: targetLang,
        skippedRowCount: auditSummary.skippedCount,
      })
    : null;

  return {
    status: 201,
    body: {
      dataset,
      insights,
      rowsCount: rows.length,
      reportJob,
      report: null,
    },
  };
}

export async function handleGetDatasetForUser(params: {
  userId: string;
  datasetId: string;
  driver: DatasetStoreDriver;
  reportDriver?: ReportStoreDriver;
}): Promise<HttpResult> {
  const owned = await params.driver.getOwnedDataset(params.userId, params.datasetId);
  if (!owned) {
    return {
      status: 404,
      body: { error: "Dataset not found or access denied." },
    };
  }
  const insights = computeWorkbookInsights(owned.rows, {
    sourceName: owned.dataset.sourceName,
    sheetName: owned.dataset.sheetName,
    isSample: false,
  });
  const savedReport = params.reportDriver
    ? await params.reportDriver.getOwnedJobAndReport({
        datasetId: params.datasetId,
        userId: params.userId,
      })
    : { job: null, report: null };
  return {
    status: 200,
    body: {
      dataset: owned.dataset,
      rows: owned.rows,
      messages: owned.messages,
      insights,
      reportJob: savedReport.job,
      report: savedReport.report,
    },
  };
}

export async function handleLookupRowsForUser(params: {
  userId: string;
  datasetId: string;
  driver: DatasetStoreDriver;
  filters: {
    product?: string;
    month?: string;
    costStatus?: "all" | "known" | "unknown" | "zero";
    limit?: number;
  };
}): Promise<HttpResult> {
  const res = await params.driver.lookupOwnedSourceRows(
    params.userId,
    params.datasetId,
    params.filters
  );
  if (!res) {
    return {
      status: 404,
      body: { error: "Source rows not found or access denied." },
    };
  }
  return { status: 200, body: res };
}

export async function handleDeleteDatasetForUser(params: {
  userId: string;
  datasetId: string;
  driver: DatasetStoreDriver;
}): Promise<HttpResult> {
  const deleted = await params.driver.deleteOwnedDataset(
    params.userId,
    params.datasetId
  );
  if (!deleted) {
    return {
      status: 404,
      body: { error: "Dataset not found or access denied." },
    };
  }
  return { status: 200, body: { deleted: true, datasetId: params.datasetId } };
}

export async function handleAnalyzeWorkspaceRequest(params: {
  question: string;
  uiLang: Lang;
  history: ConversationTurn[];
  datasetId?: string;
  isSample?: boolean;
  previewRows?: unknown[];
  previewFileName?: string;
  previewSheetName?: string;
  authUserId?: string;
  driver?: DatasetStoreDriver;
  reportDriver?: ReportStoreDriver;
  onToolStatus?: (tool: string) => void;
}): Promise<HttpResult> {
  const question = params.question.trim();
  if (!question) {
    return { status: 400, body: { error: "Question is required." } };
  }
  if (question.length > WORKSPACE_LIMITS.MAX_QUESTION_CHARS) {
    return {
      status: 400,
      body: {
        error: `Question exceeds ${WORKSPACE_LIMITS.MAX_QUESTION_CHARS} characters.`,
      },
    };
  }

  let rows: NormalizedWorkbookRow[] = [];
  let fileName = "Corner Café · 8M";
  let sheetName = "Sample";
  let isSample = false;
  let savedReportSummary: string | undefined;
  let effectiveHistory: ConversationTurn[] = params.history.slice(
    -WORKSPACE_LIMITS.MAX_HISTORY_TURNS
  );

  // Private persisted workspace path: MUST authenticate & load exclusively from user's authorized DB rows
  if (params.datasetId) {
    if (!params.authUserId || !params.driver) {
      return {
        status: 401,
        body: { error: "Sign in required to analyze a private workspace dataset." },
      };
    }

    const owned = await params.driver.getOwnedDataset(
      params.authUserId,
      params.datasetId
    );
    if (!owned) {
      return {
        status: 403,
        body: { error: "Dataset does not exist or belongs to another client." },
      };
    }

    rows = owned.rows;
    fileName = owned.dataset.fileName;
    sheetName = owned.dataset.sheetName;
    isSample = false;

    if (params.reportDriver) {
      const saved = await params.reportDriver.getOwnedJobAndReport({
        datasetId: params.datasetId,
        userId: params.authUserId,
      });
      if (saved.report) {
        savedReportSummary = formatReportAsAdvisorContext(saved.report);
      }
    }

    if (owned.messages.length > 0 && effectiveHistory.length === 0) {
      effectiveHistory = owned.messages.slice(-8).map((m) => ({
        role: m.role === "advisor" ? "assistant" : "user",
        text: m.text,
      }));
    }
  } else if (params.isSample) {
    // Public anonymous sample demo always loads canonical SAMPLE_ROWS on server
    rows = toNormalizedRows(SAMPLE_ROWS, "Corner Café · 8M", "Sample");
    fileName = "Corner Café · 8M";
    sheetName = "Sample";
    isSample = true;
  } else {
    // Ephemeral unauthenticated local sandbox preview (not persisted, capped)
    const raw = Array.isArray(params.previewRows) ? params.previewRows : [];
    if (!raw.length) {
      return {
        status: 400,
        body: { error: "Missing active dataset rows or datasetId." },
      };
    }
    if (raw.length > WORKSPACE_LIMITS.MAX_PREVIEW_ROWS) {
      return {
        status: 413,
        body: {
          error: `Unauthenticated local preview supports up to ${WORKSPACE_LIMITS.MAX_PREVIEW_ROWS} rows. Sign in to save larger files.`,
        },
      };
    }
    fileName = String(params.previewFileName || "Local Preview").slice(0, 180);
    sheetName = String(params.previewSheetName || "Sheet1").slice(0, 120);
    rows = sanitizeIncomingRows(raw, fileName, sheetName);
    if (!rows.length) {
      return { status: 400, body: { error: "No valid rows in local preview." } };
    }
    isSample = false;
  }

  const result = await analyzeWorkbookQuestion({
    question,
    history: effectiveHistory,
    uiLang: params.uiLang,
    fileName,
    sheetName,
    rows,
    isSample,
    savedReportSummary,
    onToolStatus: params.onToolStatus,
  });

  if (params.datasetId && params.authUserId && params.driver) {
    await params.driver.appendChatMessages({
      userId: params.authUserId,
      datasetId: params.datasetId,
      userQuestion: question,
      userLang: detectQuestionLang(question, params.uiLang),
      advisorResult: result,
    });
  }

  return { status: 200, body: result };
}
