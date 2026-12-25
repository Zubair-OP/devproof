import { spawn } from "node:child_process";
import { join } from "node:path";
import setup from "./helpers/database.js";
import { startFakeSupabase } from "./helpers/fake-supabase.js";

// Everything the website needs for the end to end tests: a new, empty PostgreSQL, a fake Supabase
// and the real API. Playwright starts this file, see apps/web/playwright.config.ts
//
// The API never reads a .env file here, so the tests cannot reach the real database.

const { E2E_API_PORT, E2E_SUPABASE_PORT, E2E_WEB_ORIGIN, WEB_API_SECRET } = process.env;

let databaseUrl = "";
const stopDatabase = await setup({ provide: (_name, value) => void (databaseUrl = value) });
const supabase = await startFakeSupabase({ port: Number(E2E_SUPABASE_PORT), withAccounts: true });

const api = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
  cwd: join(import.meta.dirname, ".."),
  stdio: ["ignore", "ignore", "inherit"],
  env: {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    NODE_ENV: "production",
    PORT: E2E_API_PORT,
    WEB_ORIGIN: E2E_WEB_ORIGIN,
    WEB_API_SECRET,
    DATABASE_URL: databaseUrl,
    SUPABASE_URL: supabase.url,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SUPABASE_SECRET_KEY: "sb_secret_test",
    VISITOR_HASH_SECRET: "e2e-visitor-secret-with-32-letters",
  },
});

async function stop() {
  api.kill();
  await supabase.stop();
  await stopDatabase();
  process.exit(0);
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
