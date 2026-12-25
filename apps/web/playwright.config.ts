import { defineConfig, devices } from "@playwright/test";

// Own ports, so the tests also run next to "npm run dev".
const WEB = "http://localhost:3100";
const API = "http://localhost:4100";
export const SUPABASE = "http://127.0.0.1:4200";
const WEB_API_SECRET = "e2e-website-secret-with-32-letters";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // The sandbox frame and its packages come from the internet, which can fail once.
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    // The full browser without a window. It behaves like the one that visitors have.
    channel: "chromium",
    baseURL: WEB,
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node --import tsx tests/e2e-server.ts",
      cwd: "../api",
      url: `${API}/api/v1/health`,
      timeout: 120_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
      env: {
        E2E_API_PORT: "4100",
        E2E_SUPABASE_PORT: "4200",
        E2E_WEB_ORIGIN: WEB,
        WEB_API_SECRET,
      },
    },
    {
      // The real build, because the page cache and the security rules differ in "next dev".
      // Values here win over the ones in .env.local.
      command: "npx next build && npx next start -p 3100",
      url: `${WEB}/robots.txt`,
      timeout: 240_000,
      env: {
        NEXT_PUBLIC_SITE_URL: WEB,
        NEXT_PUBLIC_API_URL: API,
        NEXT_PUBLIC_SUPABASE_URL: SUPABASE,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
        NEXT_PUBLIC_SENTRY_DSN: "",
        WEB_API_SECRET,
      },
    },
  ],
});
