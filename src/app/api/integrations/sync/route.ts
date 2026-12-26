import { NextRequest, NextResponse } from "next/server";
import {
  normalizeProviderPayload,
  parseCsvStringToSaleRows,
  validateSafeHttpsUrl,
} from "@/lib/connectorAdapters";
import { computeMetrics } from "@/lib/metrics";

/**
 * Real POS & Accounting Sync Endpoint.
 * Supports:
 * - Google Sheets live published CSV URL
 * - Live HTTPS provider API sync (Foodics, Marn, Qoyod, Wafeq, Daftra, Odoo/Zoho/QuickBooks)
 * - Direct JSON payload ingestion
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      mode?: "google-sheets" | "provider-api" | "json-payload";
      provider?: string;
      endpointUrl?: string;
      apiKey?: string;
      authHeader?: string;
      payload?: unknown;
    };

    const mode = body.mode || "json-payload";
    const provider = String(body.provider || "Custom API").trim();

    if (mode === "google-sheets") {
      const sheetUrl = validateSafeHttpsUrl(String(body.endpointUrl || ""));
      const upstream = await fetch(sheetUrl.toString(), {
        headers: { Accept: "text/csv, text/plain" },
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        return NextResponse.json(
          { error: `Google Sheets returned HTTP ${upstream.status}.` },
          { status: 502 }
        );
      }

      const csvText = await upstream.text();
      const rows = parseCsvStringToSaleRows(csvText, "Google Sheets");
      if (!rows.length) {
        return NextResponse.json(
          {
            error:
              "No valid sales/cost rows found. Ensure headers include date, product, revenue, cost.",
          },
          { status: 422 }
        );
      }

      const sourceName = "Google Sheets (Live)";
      const metrics = computeMetrics(rows, false, sourceName);
      return NextResponse.json({
        ok: true,
        provider: "Google Sheets",
        sourceName,
        rowCount: rows.length,
        rows,
        metrics,
      });
    }

    if (mode === "provider-api") {
      const apiUrl = validateSafeHttpsUrl(String(body.endpointUrl || ""));
      const apiKey = String(body.apiKey || "").trim();
      const headerName = String(body.authHeader || "Authorization").trim();

      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (apiKey && headerName) {
        headers[headerName] =
          headerName.toLowerCase() === "authorization" &&
          !/^(bearer|api-key|token)\s+/i.test(apiKey)
            ? `Bearer ${apiKey}`
            : apiKey;
      }

      const upstream = await fetch(apiUrl.toString(), {
        headers,
        signal: AbortSignal.timeout(12000),
      });

      if (!upstream.ok) {
        return NextResponse.json(
          {
            error: `${provider} API returned HTTP ${upstream.status}. Verify your partner credentials and endpoint.`,
          },
          { status: 502 }
        );
      }

      const json = (await upstream.json()) as unknown;
      const rows = normalizeProviderPayload(provider, json);
      if (!rows.length) {
        return NextResponse.json(
          {
            error: `${provider} returned JSON, but no recognizable sales rows were found.`,
          },
          { status: 422 }
        );
      }

      const sourceName = `${provider} · Live API`;
      const metrics = computeMetrics(rows, false, sourceName);
      return NextResponse.json({
        ok: true,
        provider,
        sourceName,
        rowCount: rows.length,
        rows,
        metrics,
      });
    }

    // json-payload mode
    const rows = normalizeProviderPayload(provider, body.payload);
    if (!rows.length) {
      return NextResponse.json(
        {
          error:
            "Could not extract sales rows from JSON payload. Provide an array of { date, product, revenue, cost } or a Foodics/Wafeq/Qoyod orders/invoices object.",
        },
        { status: 422 }
      );
    }

    const sourceName = `${provider} · API Ingest`;
    const metrics = computeMetrics(rows, false, sourceName);
    return NextResponse.json({
      ok: true,
      provider,
      sourceName,
      rowCount: rows.length,
      rows,
      metrics,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
