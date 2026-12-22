import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

// Lints the API, the shared package and root files.
// apps/web has its own config because it needs the Next.js rules.
export default defineConfig([
  globalIgnores(["**/dist/", "**/coverage/", "**/generated/", "apps/web/"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
]);
