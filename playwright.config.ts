import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  // Cross-browser Phase 4 compat spec runs through playwright.compat.config.ts
  // (Firefox + WebKit), not the default Chrome desktop/mobile projects.
  testIgnore: ["**/phase4-compat.spec.ts", "**/deals.spec.ts"],
  timeout: 120_000,
  workers: process.env.CI ? 2 : 3,
  use: {
    baseURL: "http://127.0.0.1:5487",
  },
  webServer: {
    command:
      "pnpm --filter @utilora/web start --hostname 127.0.0.1 --port 5487",
    url: "http://127.0.0.1:5487",
    reuseExistingServer: false,
    timeout: 60000,
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.UTILORA_CHROME_PATH
          ? { executablePath: process.env.UTILORA_CHROME_PATH }
          : undefined,
      },
    },
    {
      name: "mobile",
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        launchOptions: process.env.UTILORA_CHROME_PATH
          ? { executablePath: process.env.UTILORA_CHROME_PATH }
          : undefined,
      },
    },
  ],
});
