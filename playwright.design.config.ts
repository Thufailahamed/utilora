import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const port = 5492;
export default defineConfig({
  ...base,
  testMatch: /(design|effects)\.spec\.ts/,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `node_modules/.bin/next start --hostname 127.0.0.1 --port ${port}`,
    cwd: "apps/web",
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
