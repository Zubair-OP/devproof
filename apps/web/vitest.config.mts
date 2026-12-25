import { defineConfig } from "vitest/config";

export default defineConfig({
  // Reads the "@/" import path from tsconfig.json.
  resolve: { tsconfigPaths: true },
  // The files in e2e are for Playwright.
  test: { exclude: ["e2e/**", "node_modules/**"] },
});
