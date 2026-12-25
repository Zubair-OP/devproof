import { defineConfig } from "vitest/config";

const ALL = { lines: 100, functions: 100, branches: 100, statements: 100 };

export default defineConfig({
  test: {
    globalSetup: "tests/helpers/database.ts",
    // The first run has to create a new PostgreSQL folder.
    hookTimeout: 60_000,
    // Some tests send more than a hundred requests, and CI machines are slow.
    testTimeout: 20_000,
    // Only with "npm run test:coverage", which CI uses.
    coverage: {
      include: ["src/**/*.ts"],
      // server.ts only starts the app. The end to end test runs it.
      exclude: ["src/generated/**", "src/server.ts"],
      reporter: ["text"],
      thresholds: {
        lines: 70,
        // The rules that must never break are tested completely.
        "src/middleware/{permissions,authenticate,verifier-secret,rate-limit}.ts": ALL,
        "src/modules/verifier/*.ts": ALL,
      },
    },
  },
});
