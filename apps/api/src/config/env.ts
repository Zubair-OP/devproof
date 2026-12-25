import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    // Browsers send an origin without a path or trailing slash, so store it the same way.
    WEB_ORIGIN: z
      .url({ protocol: /^https?$/ })
      .transform((value) => new URL(value).origin)
      .optional(),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    SUPABASE_URL: z.url({ protocol: /^https?$/ }),
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z.string().min(1),
    // Optional, so the API also starts before the daily check and its emails are set up.
    VERIFIER_SECRET: z.string().min(32).optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.string().min(1).optional(),
    // Without it the API works, but it counts no views.
    VISITOR_HASH_SECRET: z.string().min(32).optional(),
    // Without it there is no cache, and the rate limits count in the memory of this server.
    REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
    // The website has the same value. It proves that a message comes from the other side.
    WEB_API_SECRET: z.string().min(32).optional(),
    SENTRY_DSN: z.url({ protocol: /^https$/ }).optional(),
  })
  .transform((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.WEB_ORIGIN) {
      ctx.addIssue({ code: "custom", path: ["WEB_ORIGIN"], message: "Required in production" });
      return z.NEVER;
    }
    return { ...env, WEB_ORIGIN: env.WEB_ORIGIN ?? "http://localhost:3000" };
  });

export type Env = z.infer<typeof envSchema>;

/**
 * Checks the environment variables once at startup, so a bad value stops the
 * server right away. The error lists names and reasons, never the values.
 */
export function loadEnv(source: NodeJS.ProcessEnv): Env {
  // An empty line in .env, such as "PORT=", means "not set".
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const result = envSchema.safeParse(filled);

  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  ${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid environment variables:\n${problems.join("\n")}`);
  }
  return result.data;
}
