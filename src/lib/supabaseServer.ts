import { NextRequest } from "next/server";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./supabase/env";
import { createClient as createServerSsrClient } from "./supabase/server";

export function isSupabaseServerConfigured(): boolean {
  return getSupabasePublicConfig().configured;
}

export interface AuthenticatedContext {
  user: User;
  accessToken: string;
  db: SupabaseClient;
}

/**
 * Verify the signed-in Supabase user cryptographically from either the
 * Authorization Bearer JWT or the HTTP-only @supabase/ssr session cookie,
 * and construct an RLS-enforced user-scoped Supabase client (auth.uid() = user.id).
 */
export async function authenticateRequest(
  req: NextRequest
): Promise<
  | {
      ok: true;
      ctx: AuthenticatedContext;
    }
  | {
      ok: false;
      status: number;
      error: string;
    }
> {
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) {
    return {
      ok: false,
      status: 503,
      error:
        "Supabase authentication is not configured yet in .env.local. Only the public sample workspace is available without Supabase credentials.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const bearerToken = match ? match[1].trim() : "";

  if (bearerToken) {
    const userScopedClient = createClient(url, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
    });

    const { data, error } = await userScopedClient.auth.getUser(bearerToken);
    if (error || !data?.user) {
      return {
        ok: false,
        status: 401,
        error: "Invalid or expired session token. Please sign in again.",
      };
    }

    return {
      ok: true,
      ctx: {
        user: data.user,
        accessToken: bearerToken,
        db: userScopedClient,
      },
    };
  }

  const ssrClient = await createServerSsrClient();
  if (ssrClient) {
    const [{ data: claimsData }, { data: userData, error: userErr }] =
      await Promise.all([
        ssrClient.auth.getClaims(),
        ssrClient.auth.getUser(),
      ]);

    if (!userErr && userData?.user && claimsData?.claims) {
      const { data: sessionData } = await ssrClient.auth.getSession();
      return {
        ok: true,
        ctx: {
          user: userData.user,
          accessToken: sessionData?.session?.access_token || "",
          db: ssrClient,
        },
      };
    }
  }

  return {
    ok: false,
    status: 401,
    error: "Authentication required. Please sign in to access private workspaces.",
  };
}
