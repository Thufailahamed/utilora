import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Set UTILORA_NEXT_DIST_DIR to test a build outside .next.
const port = 5497;
export default defineConfig({
  ...base,
  testMatch: /phase15(-1)?\.spec\.ts/,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `node_modules/.bin/next start --hostname 127.0.0.1 --port ${port}`,
    cwd: "apps/web",
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
