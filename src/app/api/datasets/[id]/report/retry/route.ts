import { after, NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { authenticateRequest } from "@/lib/supabaseServer";
import {
  processDatasetReportJob,
  runWithBestServerDriversForUser,
} from "@/lib/reportWorker";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit(`report-retry:${auth.ctx.user.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many retry requests. Please wait a moment." },
      { status: 429 }
    );
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid dataset ID" }, { status: 400 });
  }

  let requestedLang: "en" | "ar" | undefined;
  try {
    const body = (await req.json()) as { lang?: unknown };
    if (body?.lang === "ar" || body?.lang === "en") {
      requestedLang = body.lang;
    }
  } catch {
    // empty body allowed
  }

  const { workspaceDriver, reportDriver } = await runWithBestServerDriversForUser(
    auth.ctx.db
  );

  const owned = await workspaceDriver.getOwnedDataset(auth.ctx.user.id, id);
  if (!owned) {
    return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
  }

  const retryRes = await reportDriver.requestManualRetry({
    datasetId: id,
    userId: auth.ctx.user.id,
    lang: requestedLang,
  });

  if (!retryRes) {
    return NextResponse.json(
      { error: "Unable to queue report retry" },
      { status: 400 }
    );
  }

  if (retryRes.job.status === "ready" && retryRes.report) {
    return NextResponse.json({ job: retryRes.job, report: retryRes.report });
  }

  if (retryRes.job.status === "queued") {
    after(async () => {
      try {
        await processDatasetReportJob({
          datasetId: id,
          userId: auth.ctx.user.id,
          workspaceDriver,
          reportDriver,
        });
      } catch (err) {
        console.error("[tijriva] Manual report retry worker error:", err);
      }
    });
  }

  return NextResponse.json(
    { job: retryRes.job, report: retryRes.report },
    { status: 202 }
  );
}
