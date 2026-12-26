import { after, NextRequest, NextResponse } from "next/server";
import { createSupabaseReportDriver } from "@/lib/reportRepository";
import {
  processDatasetReportJob,
  runWithBestServerDriversForUser,
} from "@/lib/reportWorker";
import { authenticateRequest } from "@/lib/supabaseServer";
import {
  handleDeleteDatasetForUser,
  handleGetDatasetForUser,
} from "@/lib/workspaceHandlers";
import { createSupabaseWorkspaceDriver } from "@/lib/workspaceRepository";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const driver = createSupabaseWorkspaceDriver(auth.ctx.db);
  const reportDriver = createSupabaseReportDriver(auth.ctx.db);
  const res = await handleGetDatasetForUser({
    userId: auth.ctx.user.id,
    datasetId: id,
    driver,
    reportDriver,
  });

  if (res.status === 200) {
    const payload = res.body as {
      reportJob?: {
        status?: string;
        leaseExpiresAt?: string | null;
        attemptCount?: number;
        maxAttempts?: number;
      } | null;
    };
    const job = payload.reportJob;
    if (job) {
      const stale =
        job.status === "generating" &&
        (!job.leaseExpiresAt ||
          new Date(job.leaseExpiresAt).getTime() <= Date.now());
      if (job.status === "queued" || stale) {
        after(async () => {
          try {
            const serverDrivers = await runWithBestServerDriversForUser(
              auth.ctx.db
            );
            await processDatasetReportJob({
              datasetId: id,
              userId: auth.ctx.user.id,
              workspaceDriver: serverDrivers.workspaceDriver,
              reportDriver: serverDrivers.reportDriver,
            });
          } catch (err) {
            console.error("[tijriva] Reopen report recovery error:", err);
          }
        });
      }
    }
  }

  return NextResponse.json(res.body, { status: res.status });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const driver = createSupabaseWorkspaceDriver(auth.ctx.db);
  const res = await handleDeleteDatasetForUser({
    userId: auth.ctx.user.id,
    datasetId: id,
    driver,
  });
  return NextResponse.json(res.body, { status: res.status });
}
