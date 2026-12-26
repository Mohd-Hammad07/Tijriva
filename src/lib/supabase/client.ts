import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./env";

export function createClient(): SupabaseClient | null {
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;
  return createBrowserClient(url, publishableKey);
}
