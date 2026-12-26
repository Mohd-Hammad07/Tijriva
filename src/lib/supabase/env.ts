export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
  jwksUrl: string;
  configured: boolean;
}

/**
 * Resolve public Supabase settings from NEXT_PUBLIC_* env vars.
 * Supports both NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (recommended) and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY (legacy fallback).
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const trimmedUrl = url.replace(/\/$/, "");
  const jwksUrl = (
    process.env.SUPABASE_JWKS_URL ||
    (trimmedUrl ? `${trimmedUrl}/auth/v1/.well-known/jwks.json` : "")
  ).trim();

  const configured =
    Boolean(url) &&
    Boolean(publishableKey) &&
    !url.includes("your-project.supabase.co") &&
    !publishableKey.startsWith("your-") &&
    !publishableKey.startsWith("sb_publishable_your-");

  return {
    url,
    publishableKey,
    jwksUrl,
    configured,
  };
}
