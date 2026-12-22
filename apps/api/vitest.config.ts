import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: "tests/helpers/database.ts",
    // The first run has to create a new PostgreSQL folder.
    hookTimeout: 60_000,
  },
});
