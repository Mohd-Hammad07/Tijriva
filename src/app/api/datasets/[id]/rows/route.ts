import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/supabaseServer";
import { handleLookupRowsForUser } from "@/lib/workspaceHandlers";
import { createSupabaseWorkspaceDriver } from "@/lib/workspaceRepository";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const sp = req.nextUrl.searchParams;
  const costParam = sp.get("costStatus") || "all";
  const costStatus =
    costParam === "known" || costParam === "unknown" || costParam === "zero"
      ? costParam
      : "all";

  const driver = createSupabaseWorkspaceDriver(auth.ctx.db);
  const res = await handleLookupRowsForUser({
    userId: auth.ctx.user.id,
    datasetId: id,
    driver,
    filters: {
      product: sp.get("product") || undefined,
      month: sp.get("month") || undefined,
      costStatus,
      limit: sp.get("limit") ? Number(sp.get("limit")) : 50,
    },
  });

  return NextResponse.json(res.body, { status: res.status });
}
