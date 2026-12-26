import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "./env";

export async function createClient(): Promise<SupabaseClient | null> {
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;

  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where mutating response cookies is ignored
          // because middleware refreshes the session cookie on the request/response.
        }
      },
    },
  });
}
