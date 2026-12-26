import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/supabaseServer";
import {
  createServiceRoleSupabaseClient,
  isAuthorizedWorkerSecret,
  processDatasetReportJob,
} from "@/lib/reportWorker";
import { createSupabaseReportDriver } from "@/lib/reportRepository";
import { createSupabaseWorkspaceDriver } from "@/lib/workspaceRepository";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  let body: { datasetId?: unknown; userId?: unknown };
  try {
    body = (await req.json()) as { datasetId?: unknown; userId?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const datasetId = typeof body.datasetId === "string" ? body.datasetId.trim() : "";
  if (!/^[0-9a-f-]{36}$/i.test(datasetId)) {
    return NextResponse.json({ error: "Invalid datasetId" }, { status: 400 });
  }

  const isWorkerSecret = isAuthorizedWorkerSecret(
    req.headers.get("authorization"),
    req.headers.get("x-tijriva-worker-secret")
  );

  if (isWorkerSecret) {
    const requestedUserId =
      typeof body.userId === "string" ? body.userId.trim() : "";
    if (!/^[0-9a-f-]{36}$/i.test(requestedUserId)) {
      return NextResponse.json(
        { error: "Worker invocation requires valid userId" },
        { status: 400 }
      );
    }

    const admin = createServiceRoleSupabaseClient();
    if (!admin) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SECRET_KEY is required on the server for out-of-session worker execution.",
        },
        { status: 503 }
      );
    }

    const res = await processDatasetReportJob({
      datasetId,
      userId: requestedUserId,
      workspaceDriver: createSupabaseWorkspaceDriver(admin),
      reportDriver: createSupabaseReportDriver(admin),
    });

    return NextResponse.json(res, {
      status: res.outcome === "not_found" ? 404 : 200,
    });
  }

  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const db = createServiceRoleSupabaseClient() ?? auth.ctx.db;
  const res = await processDatasetReportJob({
    datasetId,
    userId: auth.ctx.user.id,
    workspaceDriver: createSupabaseWorkspaceDriver(db),
    reportDriver: createSupabaseReportDriver(db),
  });

  return NextResponse.json(res, {
    status: res.outcome === "not_found" ? 404 : 200,
  });
}
