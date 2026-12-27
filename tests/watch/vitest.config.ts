import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@utilora/watch-db": path.resolve(
        __dirname,
        "../../packages/watch-db/src/index.ts",
      ),
      "@utilora/watch-core": path.resolve(
        __dirname,
        "../../packages/watch-core/src/index.ts",
      ),
      "@utilora/watch-ingestion": path.resolve(
        __dirname,
        "../../packages/watch-ingestion/src/index.ts",
      ),
    },
  },
  test: {
    include: ["tests/watch/watch.test.ts"],
    environment: "node",
  },
});
