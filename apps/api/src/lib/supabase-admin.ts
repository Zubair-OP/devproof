import { createClient } from "@supabase/supabase-js";
import type { Env } from "../config/env.js";

/** The secret key can do everything in the Supabase project. Only files in lib may use this. */
export const createSupabaseAdmin = (env: Pick<Env, "SUPABASE_URL" | "SUPABASE_SECRET_KEY">) =>
  createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
