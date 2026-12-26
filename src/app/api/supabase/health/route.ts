import { NextResponse } from "next/server";
import { getSupabasePublicConfig } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const { url, publishableKey, jwksUrl, configured } =
    getSupabasePublicConfig();

  if (!configured) {
    return NextResponse.json(
      {
        configured: false,
        authHealthy: false,
        jwksReachable: false,
        databaseReadOk: false,
      },
      { status: 503 }
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const [settingsRes, jwksRes, supabase] = await Promise.all([
      fetch(`${url.replace(/\/$/, "")}/auth/v1/settings`, {
        headers: { apikey: publishableKey },
        cache: "no-store",
        signal: controller.signal,
      }),
      fetch(jwksUrl, {
        cache: "no-store",
        signal: controller.signal,
      }),
      createClient(),
    ]);

    let databaseReadOk = false;
    let sampleRows: unknown[] = [];
    let databaseError: string | null = null;

    if (supabase) {
      const { data, error } = await supabase
        .from("todos")
        .select("id, title")
        .limit(1);

      if (!error && Array.isArray(data)) {
        databaseReadOk = true;
        sampleRows = data;
      } else {
        const { data: dsData, error: dsErr } = await supabase
          .from("datasets")
          .select("id")
          .limit(1);
        if (!dsErr && Array.isArray(dsData)) {
          databaseReadOk = true;
          sampleRows = dsData;
        } else {
          databaseError = error?.message || dsErr?.message || null;
        }
      }
    }

    return NextResponse.json({
      configured: true,
      projectUrl: url,
      authHealthy: settingsRes.ok,
      jwksReachable: jwksRes.ok,
      databaseReadOk,
      sampleRows,
      databaseError,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        configured: true,
        projectUrl: url,
        authHealthy: false,
        jwksReachable: false,
        databaseReadOk: false,
        error: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
