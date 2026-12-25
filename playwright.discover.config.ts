import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const port = 5494;
export default defineConfig({
  ...base,
  testMatch: /discover\.spec\.ts/,
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `node_modules/.bin/next start --hostname 127.0.0.1 --port ${port}`,
    cwd: "apps/web",
    url: `http://127.0.0.1:${port}/discover`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
