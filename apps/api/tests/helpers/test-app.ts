import { randomUUID } from "node:crypto";
import { inject } from "vitest";
import { createApp } from "../../src/app.js";
import { loadEnv } from "../../src/config/env.js";
import type { Role } from "../../src/generated/prisma/client.js";
import type { Email } from "../../src/lib/email.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrisma } from "../../src/lib/prisma.js";
import type { RateLimiter } from "../../src/lib/rate-limiter.js";
import type { Redis } from "../../src/lib/redis.js";
import { createStorage } from "../../src/lib/storage.js";
import { createTokenVerifier } from "../../src/lib/token-verifier.js";
import { createUserEmailFinder } from "../../src/lib/user-email.js";
import { requiredEnv } from "./env.js";
import { startFakeSupabase } from "./fake-supabase.js";

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const VERIFIER_SECRET = "test-secret-with-32-letters-or-more";

/** A copy of the empty database, so test files that run at the same time do not see each other. */
async function createDatabase(): Promise<string> {
  const url = new URL(inject("databaseUrl"));
  const name = `test_${randomUUID().replaceAll("-", "")}`;
  const server = createPrisma(new URL("/postgres", url).href);
  await server.$executeRawUnsafe(`CREATE DATABASE ${name} TEMPLATE template`);
  await server.$disconnect();
  return new URL(`/${name}`, url).href;
}

/** Most tests send far more requests in a minute than a person. */
export const noLimits: RateLimiter = { take: async () => 0 };

/** The whole app on the test database, with a fake Supabase. */
export async function startTestApp({
  redis = null,
  limiter = noLimits,
  values = {},
}: { redis?: Redis | null; limiter?: RateLimiter; values?: NodeJS.ProcessEnv } = {}) {
  const prisma = createPrisma(await createDatabase());
  const supabase = await startFakeSupabase();
  const env = loadEnv({
    ...requiredEnv,
    NODE_ENV: "test",
    SUPABASE_URL: supabase.url,
    VERIFIER_SECRET,
    VISITOR_HASH_SECRET: "test-visitor-secret-with-32-letters",
    ...values,
  });
  /** Every email that the app sent. */
  const emails: Email[] = [];
  /** Every error that would go to Sentry. */
  const reported: { error: unknown; place?: string }[] = [];
  const parts = {
    env,
    logger: createLogger(env),
    prisma,
    storage: createStorage(env),
    verifyToken: createTokenVerifier(env),
    findUserEmail: createUserEmailFinder(env),
    sendEmail: async (email: Email) => {
      emails.push(email);
    },
    redis,
    limiter,
    reportError: (error: unknown, place?: string) => {
      reported.push({ error, place });
    },
  };

  return {
    ...parts,
    supabase,
    emails,
    reported,
    app: createApp(parts),

    /** Creates a logged in user with the given role. */
    async login(role: Role = "READER", isBanned = false) {
      const id = randomUUID();
      const username = `user-${id.slice(0, 8)}`;
      await prisma.profile.create({
        data: { id, username, displayName: "Test User", role, isBanned },
      });
      return { id, username, headers: bearer(supabase.token({ userId: id })) };
    },

    async stop() {
      await prisma.$disconnect();
      await supabase.stop();
    },
  };
}

export type TestUser = Awaited<ReturnType<Awaited<ReturnType<typeof startTestApp>>["login"]>>;
