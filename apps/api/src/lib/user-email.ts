import type { Env } from "../config/env.js";
import { createSupabaseAdmin } from "./supabase-admin.js";

/** Our database has no email addresses. They are private and live in Supabase Auth only. */
export type FindUserEmail = (userId: string) => Promise<string>;

export function createUserEmailFinder(
  env: Pick<Env, "SUPABASE_URL" | "SUPABASE_SECRET_KEY">,
): FindUserEmail {
  const { auth } = createSupabaseAdmin(env);

  return async (userId) => {
    const { data, error } = await auth.admin.getUserById(userId);
    if (error) throw error;
    if (!data.user.email) throw new Error("This user has no email address");
    return data.user.email;
  };
}
