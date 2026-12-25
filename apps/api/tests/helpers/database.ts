import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    databaseUrl: string;
  }
}

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Starts a new, empty PostgreSQL for the tests, so they can never touch the real database. */
export default async function setup(project: Pick<TestProject, "provide">) {
  const port = await freePort();
  const postgres = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), "devproof-test-")),
    port,
    user: "postgres",
    password: "test",
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // Do not wait for the disk. The data is thrown away, and a slow disk made tests time out in CI.
    postgresFlags: [
      "-c",
      "fsync=off",
      "-c",
      "synchronous_commit=off",
      "-c",
      "full_page_writes=off",
    ],
    onLog: () => {},
  });
  await postgres.initialise();
  await postgres.start();

  // Each test file makes its own copy of this database. See test-app.ts
  const databaseUrl = `postgresql://postgres:test@127.0.0.1:${port}/template`;
  await postgres.createDatabase("template");
  execFileSync("npx prisma migrate deploy", {
    shell: true,
    env: { ...process.env, DIRECT_URL: databaseUrl },
  });
  project.provide("databaseUrl", databaseUrl);

  return () => postgres.stop();
}
