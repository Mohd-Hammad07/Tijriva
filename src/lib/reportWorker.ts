import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  generateDatasetReport,
  type ReportModelRunner,
} from "@/agent/reportGenerator";
import {
  createSupabaseReportDriver,
  type DatasetReportJobRecord,
  type DatasetReportRecord,
  type ReportStoreDriver,
} from "./reportRepository";
import {
  createSupabaseWorkspaceDriver,
  type DatasetStoreDriver,
} from "./workspaceRepository";

export function createServiceRoleSupabaseClient(): SupabaseClient | null {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!url || !secretKey) return null;

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function isAuthorizedWorkerSecret(headerAuth: string | null, workerHeader: string | null): boolean {
  const configuredSecrets = [
    (process.env.REPORT_WORKER_SECRET || "").trim(),
    (process.env.CRON_SECRET || "").trim(),
  ].filter(Boolean);

  if (configuredSecrets.length === 0) return false;

  const candidates = [
    workerHeader?.trim() || "",
    headerAuth?.startsWith("Bearer ") ? headerAuth.slice(7).trim() : "",
  ].filter(Boolean);

  for (const candidate of candidates) {
    for (const secret of configuredSecrets) {
      const a = Buffer.from(candidate);
      const b = Buffer.from(secret);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }
  }
  return false;
}

export async function processDatasetReportJob(params: {
  datasetId: string;
  userId: string;
  workspaceDriver: DatasetStoreDriver;
  reportDriver: ReportStoreDriver;
  leaseSeconds?: number;
  customRunner?: ReportModelRunner;
}): Promise<{
  outcome: "completed" | "failed" | "skipped_already_ready" | "skipped_locked" | "not_found";
  job: DatasetReportJobRecord | null;
  report: DatasetReportRecord | null;
}> {
  const {
    datasetId,
    userId,
    workspaceDriver,
    reportDriver,
    leaseSeconds = 90,
    customRunner,
  } = params;

  const existing = await reportDriver.getOwnedJobAndReport({ datasetId, userId });
  if (existing.job?.status === "ready" && existing.report) {
    return {
      outcome: "skipped_already_ready",
      job: existing.job,
      report: existing.report,
    };
  }

  const leaseToken = crypto.randomUUID();
  const claim = await reportDriver.claimJob({
    datasetId,
    userId,
    leaseToken,
    leaseSeconds,
  });

  if (!claim.job) {
    return { outcome: "not_found", job: null, report: null };
  }

  if (!claim.claimed) {
    if (claim.job.status === "ready") {
      const loaded = await reportDriver.getOwnedJobAndReport({ datasetId, userId });
      return {
        outcome: "skipped_already_ready",
        job: loaded.job,
        report: loaded.report,
      };
    }
    return {
      outcome: claim.job.status === "failed" ? "failed" : "skipped_locked",
      job: claim.job,
      report: existing.report,
    };
  }

  const owned = await workspaceDriver.getOwnedDataset(userId, datasetId);
  if (!owned) {
    const failed = await reportDriver.failJob({
      jobId: claim.job.id,
      datasetId,
      userId,
      leaseToken,
      provider: null,
      modelName: null,
      error: "Dataset no longer exists or is inaccessible for this client.",
    });
    return { outcome: "not_found", job: failed, report: null };
  }

  const generated = await generateDatasetReport({
    rows: owned.rows,
    fileName: owned.dataset.fileName,
    sheetName: owned.dataset.sheetName,
    skippedRowCount: claim.job.skippedRowCount,
    lang: claim.job.lang,
    customRunner,
  });

  if (!generated.ok) {
    const failed = await reportDriver.failJob({
      jobId: claim.job.id,
      datasetId,
      userId,
      leaseToken,
      provider: generated.provider === "unconfigured" ? null : generated.provider,
      modelName: generated.modelName,
      error: generated.error,
    });
    return { outcome: "failed", job: failed, report: null };
  }

  const saved = await reportDriver.completeJobSuccess({
    jobId: claim.job.id,
    datasetId,
    userId,
    leaseToken,
    report: generated.report,
  });

  if (!saved) {
    const current = await reportDriver.getOwnedJobAndReport({ datasetId, userId });
    return {
      outcome: current.job?.status === "ready" ? "skipped_already_ready" : "skipped_locked",
      job: current.job,
      report: current.report,
    };
  }

  return {
    outcome: "completed",
    job: saved.job,
    report: saved.report,
  };
}

export async function runWithBestServerDriversForUser(
  fallbackUserDb: SupabaseClient
): Promise<{
  workspaceDriver: DatasetStoreDriver;
  reportDriver: ReportStoreDriver;
  usingServiceRole: boolean;
}> {
  const admin = createServiceRoleSupabaseClient();
  const db = admin ?? fallbackUserDb;
  return {
    workspaceDriver: createSupabaseWorkspaceDriver(db),
    reportDriver: createSupabaseReportDriver(db),
    usingServiceRole: Boolean(admin),
  };
}
