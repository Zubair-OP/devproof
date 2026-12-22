import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

export type Prisma = PrismaClient;

/**
 * Supabase signs its database certificate itself. With its public CA certificate we can check
 * that we really talk to Supabase, not only that the connection is encrypted.
 */
function sslFor(connectionString: string) {
  const { hostname } = new URL(connectionString);
  if (hostname === "localhost" || hostname === "127.0.0.1") return undefined;
  return { ca: readFileSync(new URL("../../certs/supabase-ca.crt", import.meta.url), "utf8") };
}

export function createPrisma(connectionString: string): Prisma {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString,
      ssl: sslFor(connectionString),
      max: 5,
      // Fail after 10 seconds instead of keeping the request open when the database is down.
      connectionTimeoutMillis: 10_000,
    }),
  });
}
