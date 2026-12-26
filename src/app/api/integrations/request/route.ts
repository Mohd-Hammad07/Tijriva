import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * Persists POS/accounting integration waitlist requests to Supabase
 * `public.integration_requests` when configured, or returns a clean queued confirmation.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      systemName?: string;
      contactEmail?: string;
    };

    const systemName = String(body.systemName || "").trim();
    const contactEmail = String(body.contactEmail || "").trim();

    if (!systemName || !contactEmail || !contactEmail.includes("@")) {
      return NextResponse.json(
        { error: "Valid systemName and contactEmail are required." },
        { status: 400 }
      );
    }

    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
    const candidateKeys = [
      process.env.SUPABASE_SECRET_KEY,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ];
    const apiKey =
      candidateKeys
        .map((k) => (k || "").trim())
        .find(
          (k) =>
            Boolean(k) &&
            !k.startsWith("your-") &&
            !k.startsWith("sb_publishable_your-")
        ) || "";

    const hasRealSupabase =
      Boolean(url) &&
      Boolean(apiKey) &&
      !url.includes("your-project.supabase.co");

    if (hasRealSupabase) {
      const supabase = createClient(url, apiKey);
      const { error } = await supabase.from("integration_requests").insert({
        system_name: systemName,
        contact_email: contactEmail,
      });

      if (error) {
        return NextResponse.json(
          { error: error.message },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        storage: "supabase",
        systemName,
        contactEmail,
      });
    }

    return NextResponse.json({
      ok: true,
      storage: "demo-queue",
      systemName,
      contactEmail,
      note: "Recorded in demo mode. Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to persist to Postgres.",
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Request error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
