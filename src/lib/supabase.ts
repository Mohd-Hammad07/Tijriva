import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";
import { getSupabasePublicConfig } from "./supabase/env";

export function isSupabaseClientConfigured(): boolean {
  return getSupabasePublicConfig().configured;
}

export const supabase: SupabaseClient | null =
  typeof window !== "undefined" ? createClient() : null;
