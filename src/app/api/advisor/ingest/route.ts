import { NextRequest, NextResponse } from "next/server";
import { normalizeProviderPayload } from "@/lib/connectorAdapters";
import { computeMetrics } from "@/lib/metrics";
import type { Lang } from "@/types/tijriva";

/**
 * Unified API to ingest POS/Accounting data and immediately ground the TIJRIVA AI Advisor.
 * External systems (Foodics, Marn, Qoyod, Wafeq, Daftra, Odoo, Zoho, QuickBooks)
 * push normalized or raw records here -> code computes deterministic metrics ->
 * optionally queries Gemini 4 Hydrogen grounded strictly in those computed metrics.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      provider?: string;
      sourceName?: string;
      payload?: unknown;
      rows?: unknown;
      question?: string;
      lang?: Lang;
    };

    const provider = String(body.provider || "External POS API").trim();
    const rawData = body.rows ?? body.payload;
    const rows = normalizeProviderPayload(provider, rawData);

    if (!rows.length) {
      return NextResponse.json(
        {
          error:
            "No valid sales rows found in `rows` or `payload`. Include date, product, revenue, and cost.",
        },
        { status: 400 }
      );
    }

    const sourceName = String(body.sourceName || `${provider} · API`).trim();
    const metrics = computeMetrics(rows, false, sourceName);
    const question = String(body.question || "").trim();
    const lang: Lang = body.lang === "ar" ? "ar" : "en";

    let advisorAnswer: string | null = null;
    let advisorMode: "gemini" | "deterministic-fallback" | "metrics-only" =
      "metrics-only";

    if (question) {
      const apiKey = process.env.GEMINI_API_KEY;
      const hasRealKey =
        Boolean(apiKey) &&
        apiKey !== "your-gemini-api-key" &&
        !apiKey?.startsWith("your-");

      if (hasRealKey) {
        try {
          const { GoogleGenAI } = await import("@google/genai");
          const ai = new GoogleGenAI({ apiKey });
          const model = (process.env.GEMINI_MODEL || "gemini-3.8-flash").trim();
          const prompt = [
            "You are the TIJRIVA AI Business Advisor for Saudi cafés and retail.",
            "STRICT RULE: Never invent numbers. Use ONLY the computed metrics JSON below.",
            "Cite exact products, row counts, and SAR impact. Remind the owner recommendations require approval.",
            `Language: ${lang === "ar" ? "Arabic" : "English"}`,
            `Computed Metrics: ${JSON.stringify(metrics)}`,
            `Question: ${question}`,
          ].join("\n");

          const result = await ai.models.generateContent({
            model,
            contents: prompt,
          });
          advisorAnswer = result.text || null;
          advisorMode = "gemini";
        } catch {
          const shownProfit = metrics.netProfit ?? metrics.grossProfit ?? 0;
          const profitLabelEn =
            metrics.netProfit !== null ? "net profit" : "gross profit";
          const profitLabelAr =
            metrics.netProfit !== null ? "صافي الربح" : "مجمل الربح";
          advisorAnswer =
            lang === "ar"
              ? `المبيعات ${metrics.totalRevenue.toLocaleString("en-US")} ريال، ${profitLabelAr} ${shownProfit.toLocaleString("en-US")} ريال (${metrics.marginPct ?? 0}%).`
              : `Sales are SAR ${metrics.totalRevenue.toLocaleString("en-US")}, ${profitLabelEn} is SAR ${shownProfit.toLocaleString("en-US")} (${metrics.marginPct ?? 0}%).`;
          advisorMode = "deterministic-fallback";
        }
      } else {
        const shownProfit = metrics.netProfit ?? metrics.grossProfit ?? 0;
        const profitLabelEn =
          metrics.netProfit !== null ? "net profit" : "gross profit";
        const profitLabelAr =
          metrics.netProfit !== null ? "صافي الربح" : "مجمل الربح";
        advisorAnswer =
          lang === "ar"
            ? `المبيعات ${metrics.totalRevenue.toLocaleString("en-US")} ريال، ${profitLabelAr} ${shownProfit.toLocaleString("en-US")} ريال (${metrics.marginPct ?? 0}%).`
            : `Sales are SAR ${metrics.totalRevenue.toLocaleString("en-US")}, ${profitLabelEn} is SAR ${shownProfit.toLocaleString("en-US")} (${metrics.marginPct ?? 0}%).`;
        advisorMode = "deterministic-fallback";
      }
    }

    return NextResponse.json({
      ok: true,
      sourceName,
      rowCount: rows.length,
      dateRange: metrics.dateRange,
      confidence: metrics.confidence,
      rows,
      metrics,
      advisorMode,
      advisorAnswer,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Ingest error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    endpoint: "/api/advisor/ingest",
    method: "POST",
    purpose:
      "Ingest POS/accounting JSON from Foodics, Marn, Qoyod, Wafeq, Daftra, QuickBooks, Zoho, or Odoo to compute deterministic metrics and ground the TIJRIVA AI Advisor.",
    schema: {
      provider: "Foodics | Marn | Qoyod | Wafeq | Daftra | QuickBooks / Zoho / Odoo",
      sourceName: "Optional label (e.g. Riyadh Olaya Branch)",
      payload: [
        {
          date: "2026-09-01",
          product: "Iced latte",
          category: "Cold Coffee",
          quantity: 120,
          revenue: 2400,
          cost: 1488,
        },
      ],
      question: "Optional question to ask the grounded AI Advisor",
      lang: "en | ar",
    },
  });
}
