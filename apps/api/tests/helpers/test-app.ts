import { randomUUID } from "node:crypto";
import { inject } from "vitest";
import { createApp } from "../../src/app.js";
import { loadEnv } from "../../src/config/env.js";
import type { Role } from "../../src/generated/prisma/client.js";
import { createLogger } from "../../src/lib/logger.js";
import { createPrisma } from "../../src/lib/prisma.js";
import { createStorage } from "../../src/lib/storage.js";
import { createTokenVerifier } from "../../src/lib/token-verifier.js";
import { requiredEnv } from "./env.js";
import { startFakeSupabase } from "./fake-supabase.js";

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The whole app on the test database, with a fake Supabase. */
export async function startTestApp() {
  const prisma = createPrisma(inject("databaseUrl"));
  const supabase = await startFakeSupabase();
  const env = loadEnv({ ...requiredEnv, NODE_ENV: "test", SUPABASE_URL: supabase.url });
  const parts = {
    env,
    logger: createLogger(env),
    prisma,
    storage: createStorage(env),
    verifyToken: createTokenVerifier(env),
  };

  return {
    ...parts,
    supabase,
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
