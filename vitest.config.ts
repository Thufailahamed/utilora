import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: [
      "tests/**/*.test.ts",
      "apps/**/*.test.ts",
      "packages/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/dist/**"],
    // Several image/PDF/OCR suites are intentionally heavy. Keeping four
    // workers avoids memory pressure on a laptop while a longer timeout stops
    // a slow codec from being reported as a logic failure.
    maxWorkers: 4,
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
