import { NextRequest, NextResponse } from "next/server";
import type {
  AgentAnalysisResponse,
  ConversationTurn,
} from "@/agent/types";
import { checkRateLimit, WORKSPACE_LIMITS } from "@/lib/rateLimit";
import { authenticateRequest } from "@/lib/supabaseServer";
import { handleAnalyzeWorkspaceRequest } from "@/lib/workspaceHandlers";
import {
  createSupabaseReportDriver,
  type ReportStoreDriver,
} from "@/lib/reportRepository";
import {
  createSupabaseWorkspaceDriver,
  type DatasetStoreDriver,
} from "@/lib/workspaceRepository";
import type { AdvisorAgentResult, Lang } from "@/types/tijriva";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const rawLen = Number(req.headers.get("content-length") || "0");
    if (rawLen > WORKSPACE_LIMITS.MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "Request body too large." },
        { status: 413 }
      );
    }

    const body = (await req.json()) as {
      question?: string;
      history?: ConversationTurn[];
      datasetId?: string;
      rows?: unknown[];
      lang?: Lang;
      isSample?: boolean;
      sourceName?: string;
      sheetName?: string;
    };

    const datasetId =
      typeof body.datasetId === "string" && body.datasetId.trim()
        ? body.datasetId.trim()
        : undefined;

    let authUserId: string | undefined;
    let driver: DatasetStoreDriver | undefined;
    let reportDriver: ReportStoreDriver | undefined;

    if (datasetId) {
      const auth = await authenticateRequest(req);
      if (!auth.ok) {
        return NextResponse.json({ error: auth.error }, { status: auth.status });
      }
      authUserId = auth.ctx.user.id;
      driver = createSupabaseWorkspaceDriver(auth.ctx.db);
      reportDriver = createSupabaseReportDriver(auth.ctx.db);
      const owned = await driver.getOwnedDataset(authUserId, datasetId);
      if (!owned) {
        return NextResponse.json(
          { error: "Dataset does not exist or belongs to another client." },
          { status: 403 }
        );
      }
    }

    const ipKey =
      authUserId ||
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "anonymous";
    const rl = checkRateLimit(
      `analyze:${ipKey}`,
      WORKSPACE_LIMITS.MAX_REQUESTS_PER_MIN,
      60_000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const uiLang: Lang = body.lang === "ar" ? "ar" : "en";
    const history: ConversationTurn[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (h) =>
              h &&
              (h.role === "user" || h.role === "assistant") &&
              typeof h.text === "string"
          )
          .slice(-WORKSPACE_LIMITS.MAX_HISTORY_TURNS)
      : [];

    const encoder = new TextEncoder();
    const emit = (
      controller: ReadableStreamDefaultController<Uint8Array>,
      obj: Record<string, unknown>
    ) => {
      controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
    };

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const res = await handleAnalyzeWorkspaceRequest({
          question: String(body.question || ""),
          uiLang,
          history,
          datasetId,
          isSample: Boolean(body.isSample),
          previewRows: body.rows,
          previewFileName: body.sourceName,
          previewSheetName: body.sheetName,
          authUserId,
          driver,
          reportDriver,
          onToolStatus: (tool) => emit(controller, { type: "status", tool }),
        });

        if (res.status !== 200) {
          emit(controller, {
            type: "error",
            status: res.status,
            error:
              (res.body as { error?: string })?.error ||
              "Analysis request rejected.",
          });
          controller.close();
          return;
        }

        const agentRes = res.body as AgentAnalysisResponse;
        const payload: AdvisorAgentResult = {
          answer: agentRes.answer,
          suggestions: agentRes.suggestions,
          chartSpec: agentRes.chartSpec,
          toolsUsed: agentRes.toolsUsed,
          mode: agentRes.provider,
          modelName: agentRes.modelName,
          providerUnavailableReason: agentRes.providerUnavailableReason,
          citation: agentRes.citation,
        };

        emit(controller, { type: "result", payload });
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Analysis error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
