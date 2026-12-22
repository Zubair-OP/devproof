import { defineConfig } from "vitest/config";

export default defineConfig({
  // Reads the "@/" import path from tsconfig.json.
  resolve: { tsconfigPaths: true },
});
