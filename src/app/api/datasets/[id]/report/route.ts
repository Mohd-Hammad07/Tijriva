import { after, NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/supabaseServer";
import {
  processDatasetReportJob,
  runWithBestServerDriversForUser,
} from "@/lib/reportWorker";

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
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid dataset ID" }, { status: 400 });
  }

  const { workspaceDriver, reportDriver } = await runWithBestServerDriversForUser(
    auth.ctx.db
  );

  const owned = await workspaceDriver.getOwnedDataset(auth.ctx.user.id, id);
  if (!owned) {
    return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
  }

  const current = await reportDriver.getOwnedJobAndReport({
    datasetId: id,
    userId: auth.ctx.user.id,
  });

  if (current.job) {
    const now = Date.now();
    const isStaleGenerating =
      current.job.status === "generating" &&
      (!current.job.leaseExpiresAt ||
        new Date(current.job.leaseExpiresAt).getTime() <= now);

    if (current.job.status === "queued" || isStaleGenerating) {
      if (isStaleGenerating && current.job.attemptCount >= current.job.maxAttempts) {
        // Recover stale lease as failed when automatic retry cap is reached
        const claim = await reportDriver.claimJob({
          datasetId: id,
          userId: auth.ctx.user.id,
          leaseToken: "00000000-0000-0000-0000-000000000000",
        });
        return NextResponse.json({
          job: claim.job ?? current.job,
          report: current.report,
        });
      }

      after(async () => {
        try {
          await processDatasetReportJob({
            datasetId: id,
            userId: auth.ctx.user.id,
            workspaceDriver,
            reportDriver,
          });
        } catch (err) {
          console.error("[tijriva] Background report recovery error:", err);
        }
      });
    }
  }

  return NextResponse.json({
    job: current.job,
    report: current.report,
  });
}
