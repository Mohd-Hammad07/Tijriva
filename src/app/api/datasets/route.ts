import { after, NextRequest, NextResponse } from "next/server";
import { checkRateLimit, WORKSPACE_LIMITS } from "@/lib/rateLimit";
import { createSupabaseReportDriver } from "@/lib/reportRepository";
import {
  processDatasetReportJob,
  runWithBestServerDriversForUser,
} from "@/lib/reportWorker";
import { authenticateRequest } from "@/lib/supabaseServer";
import { handleCreateDatasetForUser } from "@/lib/workspaceHandlers";
import { createSupabaseWorkspaceDriver } from "@/lib/workspaceRepository";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const driver = createSupabaseWorkspaceDriver(auth.ctx.db);
    const datasets = await driver.listDatasets(auth.ctx.user.id);
    return NextResponse.json({ datasets });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load datasets.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = checkRateLimit(`upload:${auth.ctx.user.id}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many uploads. Please wait ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const contentLength = Number(req.headers.get("content-length") || "0");
    if (contentLength > WORKSPACE_LIMITS.MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Upload payload exceeds 2 MB limit." },
        { status: 413 }
      );
    }

    const rawText = await req.text();
    if (rawText.length > WORKSPACE_LIMITS.MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Upload payload exceeds 2 MB limit." },
        { status: 413 }
      );
    }

    const body = JSON.parse(rawText);
    const driver = createSupabaseWorkspaceDriver(auth.ctx.db);
    const reportDriver = createSupabaseReportDriver(auth.ctx.db);
    const res = await handleCreateDatasetForUser({
      userId: auth.ctx.user.id,
      driver,
      reportDriver,
      body,
    });

    if (res.status === 201) {
      const created = res.body as {
        dataset?: { id?: string };
        reportJob?: { status?: string };
      };
      const createdId = created?.dataset?.id;
      if (createdId && created.reportJob?.status === "queued") {
        after(async () => {
          try {
            const serverDrivers = await runWithBestServerDriversForUser(
              auth.ctx.db
            );
            await processDatasetReportJob({
              datasetId: createdId,
              userId: auth.ctx.user.id,
              workspaceDriver: serverDrivers.workspaceDriver,
              reportDriver: serverDrivers.reportDriver,
            });
          } catch (err) {
            console.error("[tijriva] Background report worker error:", err);
          }
        });
      }
    }

    return NextResponse.json(res.body, { status: res.status });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Upload failed.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
