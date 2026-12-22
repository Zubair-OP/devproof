/** Values that are required but never used for a real connection. */
export const requiredEnv = {
  DATABASE_URL: "postgresql://postgres:test@127.0.0.1:1/none",
  SUPABASE_URL: "http://127.0.0.1:1",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test",
};
