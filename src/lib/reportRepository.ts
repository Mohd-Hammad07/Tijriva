import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentLang } from "@/agent/types";
import type { GeneratedReportPayload } from "@/agent/reportGenerator";

export type ReportJobStatus = "queued" | "generating" | "ready" | "failed";

export interface DatasetReportJobRecord {
  id: string;
  datasetId: string;
  userId: string;
  lang: AgentLang;
  skippedRowCount: number;
  status: ReportJobStatus;
  attemptCount: number;
  maxAttempts: number;
  leaseToken: string | null;
  leaseExpiresAt: string | null;
  provider: string | null;
  modelName: string | null;
  lastError: string | null;
  queuedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface DatasetReportRecord {
  id: string;
  datasetId: string;
  jobId: string;
  userId: string;
  lang: AgentLang;
  provider: "gemini" | "ollama";
  modelName: string;
  title: string;
  summary: string;
  metadata: GeneratedReportPayload["metadata"];
  verifiedFacts: GeneratedReportPayload["verifiedFacts"];
  sections: GeneratedReportPayload["sections"];
  sourceRowRefs: GeneratedReportPayload["sourceRowRefs"];
  toolsUsed: string[];
  validationPassed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClaimReportJobResult {
  claimed: boolean;
  job: DatasetReportJobRecord | null;
}

export interface ReportStoreDriver {
  enqueueJobIdempotent(params: {
    datasetId: string;
    userId: string;
    lang: AgentLang;
    skippedRowCount: number;
  }): Promise<DatasetReportJobRecord>;
  getOwnedJobAndReport(params: {
    datasetId: string;
    userId: string;
  }): Promise<{ job: DatasetReportJobRecord | null; report: DatasetReportRecord | null }>;
  claimJob(params: {
    datasetId: string;
    userId: string;
    leaseToken: string;
    leaseSeconds?: number;
  }): Promise<ClaimReportJobResult>;
  completeJobSuccess(params: {
    jobId: string;
    datasetId: string;
    userId: string;
    leaseToken: string;
    report: GeneratedReportPayload;
  }): Promise<{ job: DatasetReportJobRecord; report: DatasetReportRecord } | null>;
  failJob(params: {
    jobId: string;
    datasetId: string;
    userId: string;
    leaseToken: string;
    provider: string | null;
    modelName: string | null;
    error: string;
  }): Promise<DatasetReportJobRecord | null>;
  requestManualRetry(params: {
    datasetId: string;
    userId: string;
    lang?: AgentLang;
  }): Promise<{ job: DatasetReportJobRecord; report: DatasetReportRecord | null } | null>;
  listStaleRecoverableJobs(limit?: number): Promise<DatasetReportJobRecord[]>;
}

function mapJobRow(row: Record<string, unknown>): DatasetReportJobRecord {
  return {
    id: String(row.id),
    datasetId: String(row.dataset_id),
    userId: String(row.user_id),
    lang: row.lang === "ar" ? "ar" : "en",
    skippedRowCount: Number(row.skipped_row_count ?? 0),
    status: (row.status as ReportJobStatus) || "queued",
    attemptCount: Number(row.attempt_count ?? 0),
    maxAttempts: Number(row.max_attempts ?? 3),
    leaseToken: row.lease_token ? String(row.lease_token) : null,
    leaseExpiresAt: row.lease_expires_at ? String(row.lease_expires_at) : null,
    provider: row.provider ? String(row.provider) : null,
    modelName: row.model_name ? String(row.model_name) : null,
    lastError: row.last_error ? String(row.last_error) : null,
    queuedAt: String(row.queued_at || new Date().toISOString()),
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function mapReportRow(row: Record<string, unknown>): DatasetReportRecord {
  return {
    id: String(row.id),
    datasetId: String(row.dataset_id),
    jobId: String(row.job_id),
    userId: String(row.user_id),
    lang: row.lang === "ar" ? "ar" : "en",
    provider: row.provider === "ollama" ? "ollama" : "gemini",
    modelName: String(row.model_name),
    title: String(row.title),
    summary: String(row.summary),
    metadata: row.metadata as GeneratedReportPayload["metadata"],
    verifiedFacts: row.verified_facts as GeneratedReportPayload["verifiedFacts"],
    sections: row.sections as GeneratedReportPayload["sections"],
    sourceRowRefs: (Array.isArray(row.source_row_refs)
      ? row.source_row_refs
      : []) as GeneratedReportPayload["sourceRowRefs"],
    toolsUsed: Array.isArray(row.tools_used) ? (row.tools_used as string[]) : [],
    validationPassed: Boolean(row.validation_passed),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function createSupabaseReportDriver(db: SupabaseClient): ReportStoreDriver {
  return {
    async enqueueJobIdempotent({ datasetId, userId, lang, skippedRowCount }) {
      const { data: existing } = await db
        .from("dataset_report_jobs")
        .select("*")
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .maybeSingle();

      if (existing) {
        return mapJobRow(existing as Record<string, unknown>);
      }

      const { data, error } = await db
        .from("dataset_report_jobs")
        .upsert(
          {
            dataset_id: datasetId,
            user_id: userId,
            lang,
            skipped_row_count: Math.max(0, Math.floor(skippedRowCount)),
            status: "queued",
            attempt_count: 0,
            max_attempts: 3,
          },
          { onConflict: "dataset_id", ignoreDuplicates: true }
        )
        .select("*")
        .maybeSingle();

      if (data) {
        return mapJobRow(data as Record<string, unknown>);
      }

      const { data: fallbackRow, error: fetchErr } = await db
        .from("dataset_report_jobs")
        .select("*")
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .single();

      if (fetchErr || !fallbackRow) {
        throw new Error(error?.message || fetchErr?.message || "Failed to enqueue report job");
      }

      return mapJobRow(fallbackRow as Record<string, unknown>);
    },

    async getOwnedJobAndReport({ datasetId, userId }) {
      const [jobRes, reportRes] = await Promise.all([
        db
          .from("dataset_report_jobs")
          .select("*")
          .eq("dataset_id", datasetId)
          .eq("user_id", userId)
          .maybeSingle(),
        db
          .from("dataset_reports")
          .select("*")
          .eq("dataset_id", datasetId)
          .eq("user_id", userId)
          .maybeSingle(),
      ]);

      return {
        job: jobRes.data ? mapJobRow(jobRes.data as Record<string, unknown>) : null,
        report: reportRes.data
          ? mapReportRow(reportRes.data as Record<string, unknown>)
          : null,
      };
    },

    async claimJob({ datasetId, userId, leaseToken, leaseSeconds = 90 }) {
      const { data, error } = await db.rpc("claim_dataset_report_job", {
        p_dataset_id: datasetId,
        p_user_id: userId,
        p_lease_token: leaseToken,
        p_lease_seconds: leaseSeconds,
      });

      if (error) {
        throw new Error(`claim_dataset_report_job failed: ${error.message}`);
      }

      const row = Array.isArray(data)
        ? (data[0] as Record<string, unknown> | undefined)
        : undefined;
      if (!row) return { claimed: false, job: null };

      const { data: fullRow } = await db
        .from("dataset_report_jobs")
        .select("*")
        .eq("id", String(row.job_id))
        .eq("user_id", userId)
        .single();

      return {
        claimed: Boolean(row.claimed),
        job: fullRow ? mapJobRow(fullRow as Record<string, unknown>) : null,
      };
    },

    async completeJobSuccess({ jobId, datasetId, userId, leaseToken, report }) {
      const nowIso = new Date().toISOString();

      const { data: savedJob, error: jobErr } = await db
        .from("dataset_report_jobs")
        .update({
          status: "ready",
          provider: report.provider,
          model_name: report.modelName,
          last_error: null,
          lease_token: null,
          lease_expires_at: null,
          completed_at: nowIso,
        })
        .eq("id", jobId)
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .eq("lease_token", leaseToken)
        .select("*")
        .maybeSingle();

      if (jobErr || !savedJob) {
        return null;
      }

      const { data: savedReport, error: reportErr } = await db
        .from("dataset_reports")
        .upsert(
          {
            dataset_id: datasetId,
            job_id: jobId,
            user_id: userId,
            lang: report.lang,
            provider: report.provider,
            model_name: report.modelName,
            title: report.title,
            summary: report.summary,
            metadata: report.metadata,
            verified_facts: report.verifiedFacts,
            sections: report.sections,
            source_row_refs: report.sourceRowRefs,
            tools_used: report.toolsUsed,
            validation_passed: report.validationPassed,
          },
          { onConflict: "dataset_id" }
        )
        .select("*")
        .single();

      if (reportErr || !savedReport) {
        throw new Error(reportErr?.message || "Failed to persist generated report");
      }

      return {
        job: mapJobRow(savedJob as Record<string, unknown>),
        report: mapReportRow(savedReport as Record<string, unknown>),
      };
    },

    async failJob({
      jobId,
      datasetId,
      userId,
      leaseToken,
      provider,
      modelName,
      error: errText,
    }) {
      const { data, error } = await db
        .from("dataset_report_jobs")
        .update({
          status: "failed",
          provider,
          model_name: modelName,
          last_error: errText.slice(0, 600),
          lease_token: null,
          lease_expires_at: null,
        })
        .eq("id", jobId)
        .eq("dataset_id", datasetId)
        .eq("user_id", userId)
        .eq("lease_token", leaseToken)
        .select("*")
        .maybeSingle();

      if (error || !data) return null;
      return mapJobRow(data as Record<string, unknown>);
    },

    async requestManualRetry({ datasetId, userId, lang }) {
      const current = await this.getOwnedJobAndReport({ datasetId, userId });
      if (!current.job) {
        const created = await this.enqueueJobIdempotent({
          datasetId,
          userId,
          lang: lang || "en",
          skippedRowCount: 0,
        });
        return { job: created, report: null };
      }

      if (current.job.status === "ready" && current.report) {
        return { job: current.job, report: current.report };
      }

      const nowMs = Date.now();
      const leaseValid =
        current.job.status === "generating" &&
        current.job.leaseExpiresAt &&
        new Date(current.job.leaseExpiresAt).getTime() > nowMs;

      if (leaseValid) {
        return { job: current.job, report: current.report };
      }

      const bumpedMax = Math.max(
        current.job.maxAttempts,
        current.job.attemptCount + 3
      );

      const { data, error } = await db
        .from("dataset_report_jobs")
        .update({
          status: "queued",
          max_attempts: Math.min(20, bumpedMax),
          lease_token: null,
          lease_expires_at: null,
          last_error: null,
          ...(lang ? { lang } : {}),
        })
        .eq("id", current.job.id)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (error || !data) return null;
      return { job: mapJobRow(data as Record<string, unknown>), report: null };
    },

    async listStaleRecoverableJobs(limit = 10) {
      const nowIso = new Date().toISOString();
      const { data } = await db
        .from("dataset_report_jobs")
        .select("*")
        .or(`status.eq.queued,and(status.eq.generating,lease_expires_at.lt.${nowIso})`)
        .order("updated_at", { ascending: true })
        .limit(limit);

      if (!data) return [];
      return data.map((row) => mapJobRow(row as Record<string, unknown>));
    },
  };
}

/**
 * In-memory ReportStoreDriver used for deterministic multi-client & lifecycle unit tests.
 */
export function createInMemoryReportDriver(): ReportStoreDriver {
  const jobsByDataset = new Map<string, DatasetReportJobRecord>();
  const reportsByDataset = new Map<string, DatasetReportRecord>();

  return {
    async enqueueJobIdempotent({ datasetId, userId, lang, skippedRowCount }) {
      const existing = jobsByDataset.get(datasetId);
      if (existing) {
        if (existing.userId !== userId) {
          throw new Error("Dataset report job belongs to another user");
        }
        return { ...existing };
      }
      const now = new Date().toISOString();
      const job: DatasetReportJobRecord = {
        id: crypto.randomUUID(),
        datasetId,
        userId,
        lang,
        skippedRowCount: Math.max(0, Math.floor(skippedRowCount)),
        status: "queued",
        attemptCount: 0,
        maxAttempts: 3,
        leaseToken: null,
        leaseExpiresAt: null,
        provider: null,
        modelName: null,
        lastError: null,
        queuedAt: now,
        startedAt: null,
        completedAt: null,
        updatedAt: now,
      };
      jobsByDataset.set(datasetId, job);
      return { ...job };
    },

    async getOwnedJobAndReport({ datasetId, userId }) {
      const job = jobsByDataset.get(datasetId);
      const report = reportsByDataset.get(datasetId);
      return {
        job: job && job.userId === userId ? { ...job } : null,
        report: report && report.userId === userId ? { ...report } : null,
      };
    },

    async claimJob({ datasetId, userId, leaseToken, leaseSeconds = 90 }) {
      const job = jobsByDataset.get(datasetId);
      if (!job || job.userId !== userId) {
        return { claimed: false, job: null };
      }
      const now = Date.now();
      if (job.status === "ready" || job.status === "failed") {
        return { claimed: false, job: { ...job } };
      }
      if (
        job.status === "generating" &&
        job.leaseExpiresAt &&
        new Date(job.leaseExpiresAt).getTime() > now
      ) {
        return { claimed: false, job: { ...job } };
      }
      if (job.attemptCount >= job.maxAttempts) {
        job.status = "failed";
        job.leaseToken = null;
        job.leaseExpiresAt = null;
        job.lastError =
          job.lastError ||
          "Background generation was interrupted and reached the automatic retry limit.";
        job.updatedAt = new Date(now).toISOString();
        return { claimed: false, job: { ...job } };
      }

      job.status = "generating";
      job.attemptCount += 1;
      job.leaseToken = leaseToken;
      job.leaseExpiresAt = new Date(now + leaseSeconds * 1000).toISOString();
      job.startedAt = job.startedAt || new Date(now).toISOString();
      job.lastError = null;
      job.updatedAt = new Date(now).toISOString();
      return { claimed: true, job: { ...job } };
    },

    async completeJobSuccess({ jobId, datasetId, userId, leaseToken, report }) {
      const job = jobsByDataset.get(datasetId);
      if (
        !job ||
        job.id !== jobId ||
        job.userId !== userId ||
        job.leaseToken !== leaseToken
      ) {
        return null;
      }

      const now = new Date().toISOString();
      job.status = "ready";
      job.provider = report.provider;
      job.modelName = report.modelName;
      job.lastError = null;
      job.leaseToken = null;
      job.leaseExpiresAt = null;
      job.completedAt = now;
      job.updatedAt = now;

      const savedReport: DatasetReportRecord = {
        id: reportsByDataset.get(datasetId)?.id || crypto.randomUUID(),
        datasetId,
        jobId,
        userId,
        lang: report.lang,
        provider: report.provider,
        modelName: report.modelName,
        title: report.title,
        summary: report.summary,
        metadata: report.metadata,
        verifiedFacts: report.verifiedFacts,
        sections: report.sections,
        sourceRowRefs: report.sourceRowRefs,
        toolsUsed: report.toolsUsed,
        validationPassed: report.validationPassed,
        createdAt: reportsByDataset.get(datasetId)?.createdAt || now,
        updatedAt: now,
      };
      reportsByDataset.set(datasetId, savedReport);
      return { job: { ...job }, report: { ...savedReport } };
    },

    async failJob({
      jobId,
      datasetId,
      userId,
      leaseToken,
      provider,
      modelName,
      error,
    }) {
      const job = jobsByDataset.get(datasetId);
      if (
        !job ||
        job.id !== jobId ||
        job.userId !== userId ||
        job.leaseToken !== leaseToken
      ) {
        return null;
      }
      job.status = "failed";
      job.provider = provider;
      job.modelName = modelName;
      job.lastError = error.slice(0, 600);
      job.leaseToken = null;
      job.leaseExpiresAt = null;
      job.updatedAt = new Date().toISOString();
      return { ...job };
    },

    async requestManualRetry({ datasetId, userId, lang }) {
      const job = jobsByDataset.get(datasetId);
      const report = reportsByDataset.get(datasetId) || null;
      if (!job || job.userId !== userId) return null;
      if (job.status === "ready" && report) {
        return { job: { ...job }, report: { ...report } };
      }
      const now = Date.now();
      if (
        job.status === "generating" &&
        job.leaseExpiresAt &&
        new Date(job.leaseExpiresAt).getTime() > now
      ) {
        return { job: { ...job }, report: null };
      }
      job.status = "queued";
      job.maxAttempts = Math.min(20, Math.max(job.maxAttempts, job.attemptCount + 3));
      job.leaseToken = null;
      job.leaseExpiresAt = null;
      job.lastError = null;
      if (lang) job.lang = lang;
      job.updatedAt = new Date(now).toISOString();
      return { job: { ...job }, report: null };
    },

    async listStaleRecoverableJobs(limit = 10) {
      const now = Date.now();
      const list: DatasetReportJobRecord[] = [];
      for (const job of jobsByDataset.values()) {
        if (
          job.status === "queued" ||
          (job.status === "generating" &&
            (!job.leaseExpiresAt || new Date(job.leaseExpiresAt).getTime() < now))
        ) {
          list.push({ ...job });
        }
        if (list.length >= limit) break;
      }
      return list;
    },
  };
}
