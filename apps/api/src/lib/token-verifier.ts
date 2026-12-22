import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";
import { AppError } from "./app-error.js";

export interface TokenUser {
  id: string;
  /** Written by the user. Never use it for permissions. */
  metadata: Record<string, unknown>;
}

/** Returns the user of a valid token, or null when the token cannot be trusted. */
export type VerifyToken = (token: string) => Promise<TokenUser | null>;

export function createTokenVerifier(
  env: Pick<Env, "SUPABASE_URL" | "SUPABASE_PUBLISHABLE_KEY">,
): VerifyToken {
  // The server only checks tokens. It must not store or refresh a session of its own.
  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  return async (token) => {
    let result;
    try {
      // Checks the signature with the public keys of our project, and the expiry time.
      result = await supabase.auth.getClaims(token);
    } catch {
      // A badly formed token can throw instead of returning an error.
      return null;
    }

    // Supabase is down. That is not the user's fault, so do not log them out with a 401.
    if (isAuthRetryableFetchError(result.error)) {
      throw new AppError(503, "AUTH_UNAVAILABLE", "Login is not available. Try again soon.");
    }

    const claims = result.data?.claims;
    if (!claims?.sub || claims.role !== "authenticated") return null;
    return { id: claims.sub, metadata: claims.user_metadata ?? {} };
  };
}
