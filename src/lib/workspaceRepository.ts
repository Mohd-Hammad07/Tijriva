import type { SupabaseClient } from "@supabase/supabase-js";
import { computeDeterministicFingerprint } from "@/agent/excelParser";
import type {
  AgentAnalysisResponse,
  ImportAuditSummary,
  NormalizedWorkbookRow,
} from "@/agent/types";
import type { ChatMessage, SavedDatasetMeta } from "@/types/tijriva";

export interface DatasetStoreDriver {
  listDatasets(userId: string): Promise<SavedDatasetMeta[]>;
  findDatasetByFingerprint(
    userId: string,
    fingerprint: string
  ): Promise<SavedDatasetMeta | null>;
  createDatasetWithRows(params: {
    userId: string;
    sourceName: string;
    fileName: string;
    sheetName: string;
    costBasis: "total" | "unit";
    hasOperatingExpenses: boolean;
    acceptedRows: number;
    skippedRows: number;
    unknownCostRows: number;
    zeroCostRows: number;
    fingerprint: string;
    auditSummary: ImportAuditSummary;
    rows: NormalizedWorkbookRow[];
  }): Promise<SavedDatasetMeta>;
  getOwnedDataset(
    userId: string,
    datasetId: string
  ): Promise<{
    dataset: SavedDatasetMeta;
    rows: NormalizedWorkbookRow[];
    messages: ChatMessage[];
  } | null>;
  lookupOwnedSourceRows(
    userId: string,
    datasetId: string,
    filters: {
      product?: string;
      month?: string;
      costStatus?: "all" | "known" | "unknown" | "zero";
      limit?: number;
    }
  ): Promise<{ dataset: SavedDatasetMeta; rows: NormalizedWorkbookRow[] } | null>;
  appendChatMessages(params: {
    userId: string;
    datasetId: string;
    userQuestion: string;
    userLang: "en" | "ar";
    advisorResult: AgentAnalysisResponse;
  }): Promise<void>;
  deleteOwnedDataset(userId: string, datasetId: string): Promise<boolean>;
}

interface DatasetRowRecord {
  id: string;
  user_id: string;
  source_name: string;
  file_name: string;
  sheet_name: string;
  content_fingerprint: string;
  accepted_rows: number;
  skipped_rows: number;
  unknown_cost_rows: number;
  zero_cost_rows: number;
  has_opex: boolean;
  created_at: string;
  audit_summary: ImportAuditSummary | null;
}

function mapDatasetMeta(rec: DatasetRowRecord): SavedDatasetMeta {
  return {
    id: rec.id,
    sourceName: rec.source_name,
    fileName: rec.file_name,
    sheetName: rec.sheet_name,
    contentFingerprint: rec.content_fingerprint,
    acceptedRows: rec.accepted_rows,
    skippedRows: rec.skipped_rows,
    unknownCostRows: rec.unknown_cost_rows,
    zeroCostRows: rec.zero_cost_rows,
    hasOperatingExpenses: Boolean(rec.has_opex),
    createdAt: rec.created_at,
    auditSummary: rec.audit_summary || null,
  };
}

export function createSupabaseWorkspaceDriver(
  db: SupabaseClient
): DatasetStoreDriver {
  return {
    async listDatasets(userId: string) {
      const { data, error } = await db
        .from("datasets")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) throw new Error(error.message);
      return ((data as DatasetRowRecord[]) || []).map(mapDatasetMeta);
    },

    async findDatasetByFingerprint(userId: string, fingerprint: string) {
      const { data, error } = await db
        .from("datasets")
        .select("*")
        .eq("user_id", userId)
        .eq("content_fingerprint", fingerprint)
        .maybeSingle();

      if (error) throw new Error(error.message);
      return data ? mapDatasetMeta(data as DatasetRowRecord) : null;
    },

    async createDatasetWithRows(params) {
      const { data: dsData, error: dsErr } = await db
        .from("datasets")
        .insert({
          user_id: params.userId,
          source_name: params.sourceName,
          file_name: params.fileName,
          sheet_name: params.sheetName,
          content_fingerprint: params.fingerprint,
          cost_basis: params.costBasis,
          has_opex: params.hasOperatingExpenses,
          accepted_rows: params.acceptedRows,
          skipped_rows: params.skippedRows,
          unknown_cost_rows: params.unknownCostRows,
          zero_cost_rows: params.zeroCostRows,
          audit_summary: params.auditSummary,
        })
        .select("*")
        .single();

      if (dsErr || !dsData) {
        throw new Error(dsErr?.message || "Failed to create dataset record.");
      }

      const dataset = mapDatasetMeta(dsData as DatasetRowRecord);

      // Batch insert rows in chunks of 500
      for (let i = 0; i < params.rows.length; i += 500) {
        const chunk = params.rows.slice(i, i + 500).map((r) => ({
          dataset_id: dataset.id,
          user_id: params.userId,
          source_row_number: r.sourceRowNumber,
          sale_date: r.date,
          product: r.product,
          category: r.category,
          quantity: r.quantity,
          revenue: r.revenue,
          cost: r.costKnown ? r.cost : null,
          cost_known: r.costKnown,
          opex: r.opex,
        }));

        const { error: rowsErr } = await db.from("dataset_rows").insert(chunk);
        if (rowsErr) {
          // Compensating cleanup if chunk fails
          await db
            .from("datasets")
            .delete()
            .eq("id", dataset.id)
            .eq("user_id", params.userId);
          throw new Error(rowsErr.message);
        }
      }

      return dataset;
    },

    async getOwnedDataset(userId: string, datasetId: string) {
      const { data: dsData, error: dsErr } = await db
        .from("datasets")
        .select("*")
        .eq("id", datasetId)
        .eq("user_id", userId)
        .maybeSingle();

      if (dsErr) throw new Error(dsErr.message);
      if (!dsData) return null;

      const dataset = mapDatasetMeta(dsData as DatasetRowRecord);

      const { data: rowData, error: rowErr } = await db
        .from("dataset_rows")
        .select("*")
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .order("source_row_number", { ascending: true });

      if (rowErr) throw new Error(rowErr.message);

      const rows: NormalizedWorkbookRow[] = (
        (rowData as Array<{
          source_row_number: number;
          sale_date: string;
          product: string;
          category: string;
          quantity: number;
          revenue: number;
          cost: number | null;
          cost_known: boolean;
          opex: number | null;
        }>) || []
      ).map((r) => ({
        date: String(r.sale_date).slice(0, 10),
        product: r.product,
        category: r.category || "General",
        quantity: Number(r.quantity),
        revenue: Number(r.revenue),
        cost: r.cost_known && r.cost !== null ? Number(r.cost) : null,
        costKnown: Boolean(r.cost_known) && r.cost !== null,
        opex: r.opex !== null ? Number(r.opex) : null,
        sourceFile: dataset.fileName,
        sheetName: dataset.sheetName,
        sourceRowNumber: r.source_row_number,
      }));

      const { data: msgData, error: msgErr } = await db
        .from("advisor_messages")
        .select("*")
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .order("created_at", { ascending: true });

      if (msgErr) throw new Error(msgErr.message);

      const messages: ChatMessage[] = (
        (msgData as Array<{
          id: string;
          role: "user" | "advisor";
          content: string;
          metadata: Record<string, unknown> | null;
        }>) || []
      ).map((m) => {
        const meta = m.metadata || {};
        return {
          id: m.id,
          role: m.role,
          text: m.content,
          mode: meta.mode as ChatMessage["mode"],
          modelName: meta.modelName as string | undefined,
          providerUnavailableReason: meta.providerUnavailableReason as
            | string
            | undefined,
          toolsUsed: Array.isArray(meta.toolsUsed)
            ? (meta.toolsUsed as string[])
            : undefined,
          chartSpec: meta.chartSpec as ChatMessage["chartSpec"],
          citation: meta.citation as ChatMessage["citation"],
          trace: meta.trace as string | undefined,
        };
      });

      return { dataset, rows, messages };
    },

    async lookupOwnedSourceRows(userId, datasetId, filters) {
      const owned = await this.getOwnedDataset(userId, datasetId);
      if (!owned) return null;

      let rows = owned.rows;
      if (filters.product) {
        const q = filters.product.toLowerCase().trim();
        rows = rows.filter((r) => r.product.toLowerCase().includes(q));
      }
      if (filters.month) {
        const m = filters.month.trim();
        rows = rows.filter((r) => r.date.startsWith(m));
      }
      if (filters.costStatus === "unknown") {
        rows = rows.filter((r) => !r.costKnown);
      } else if (filters.costStatus === "zero") {
        rows = rows.filter((r) => r.costKnown && r.cost === 0);
      } else if (filters.costStatus === "known") {
        rows = rows.filter((r) => r.costKnown);
      }

      const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
      return { dataset: owned.dataset, rows: rows.slice(0, limit) };
    },

    async appendChatMessages(params) {
      const { error } = await db.from("advisor_messages").insert([
        {
          dataset_id: params.datasetId,
          user_id: params.userId,
          role: "user",
          lang: params.userLang,
          content: params.userQuestion,
          metadata: {},
        },
        {
          dataset_id: params.datasetId,
          user_id: params.userId,
          role: "advisor",
          lang: params.advisorResult.lang,
          content: params.advisorResult.answer,
          metadata: {
            mode: params.advisorResult.provider,
            modelName: params.advisorResult.modelName,
            providerUnavailableReason:
              params.advisorResult.providerUnavailableReason,
            toolsUsed: params.advisorResult.toolsUsed,
            chartSpec: params.advisorResult.chartSpec,
            citation: params.advisorResult.citation,
          },
        },
      ]);

      if (error) throw new Error(error.message);
    },

    async deleteOwnedDataset(userId: string, datasetId: string) {
      const { data, error } = await db
        .from("datasets")
        .delete()
        .eq("id", datasetId)
        .eq("user_id", userId)
        .select("id");

      if (error) throw new Error(error.message);
      return Array.isArray(data) && data.length > 0;
    },
  };
}

/**
 * Recompute canonical dataset fingerprint server-side so browser cannot spoof deduplication.
 */
export function computeServerDatasetFingerprint(
  fileName: string,
  sheetName: string,
  costBasis: "total" | "unit",
  rows: NormalizedWorkbookRow[]
): string {
  return computeDeterministicFingerprint(
    JSON.stringify({
      fileName,
      sheetName,
      costBasis,
      rows: rows.map((r) => [
        r.sourceRowNumber,
        r.date,
        r.product,
        r.quantity,
        r.revenue,
        r.cost,
        r.opex,
      ]),
    })
  );
}
