function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is missing. Add it to apps/web/.env.local.`);
  return value;
}

/**
 * Public settings. Next.js replaces each process.env name at build time, so the full name must be
 * written out. They are read on use, so the build works without them.
 */
export const publicEnv = {
  /** Used in canonical links. CI builds without it, so it has a local value. */
  get siteUrl() {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").origin;
  },
  get apiUrl() {
    return required("NEXT_PUBLIC_API_URL", process.env.NEXT_PUBLIC_API_URL);
  },
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
  },
  get supabaseKey() {
    return required(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
  },
};
