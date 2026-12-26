import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { rows = [] } = await req.json();
  const header = "date,product,category,quantity,revenue,cost";
  const lines = rows.map((r: Record<string, unknown>) =>
    [r.date, `"${String(r.product || "").replace(/"/g, '""')}"`, `"${String(r.category || "").replace(/"/g, '""')}"`, r.quantity, r.revenue, r.cost].join(",")
  );
  const csv = [header, ...lines].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="TIJRIVA-Export.csv"',
    },
  });
}
