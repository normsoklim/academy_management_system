import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Same "@/" alias as tsconfig.json, so tests can import app code the way the app does.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Playwright specs live in e2e/ and run with `pnpm test:e2e`, not Vitest.
  test: { exclude: ["e2e/**", "node_modules/**"] },
});
