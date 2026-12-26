import { NextRequest, NextResponse } from "next/server";
import {
  createServiceRoleSupabaseClient,
  isAuthorizedWorkerSecret,
  processDatasetReportJob,
} from "@/lib/reportWorker";
import { createSupabaseReportDriver } from "@/lib/reportRepository";
import { createSupabaseWorkspaceDriver } from "@/lib/workspaceRepository";

export const runtime = "nodejs";
export const maxDuration = 60;

async function handleRecoverySweep(req: NextRequest) {
  const authorized = isAuthorizedWorkerSecret(
    req.headers.get("authorization"),
    req.headers.get("x-tijriva-worker-secret")
  );
  if (!authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createServiceRoleSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          "SUPABASE_SECRET_KEY is not configured; automated background recovery sweep is paused.",
      },
      { status: 503 }
    );
  }

  const reportDriver = createSupabaseReportDriver(admin);
  const workspaceDriver = createSupabaseWorkspaceDriver(admin);

  const recoverable = await reportDriver.listStaleRecoverableJobs(5);
  const results = [];

  for (const job of recoverable) {
    const res = await processDatasetReportJob({
      datasetId: job.datasetId,
      userId: job.userId,
      workspaceDriver,
      reportDriver,
    });
    results.push({
      jobId: job.id,
      datasetId: job.datasetId,
      outcome: res.outcome,
    });
  }

  return NextResponse.json({
    recoveredCount: results.length,
    results,
  });
}

export async function GET(req: NextRequest) {
  return handleRecoverySweep(req);
}

export async function POST(req: NextRequest) {
  return handleRecoverySweep(req);
}
